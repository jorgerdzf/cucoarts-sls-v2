'use strict';

/* Lo único del panel que habla con AWS. Usa el AWS CLI de esta PC con el perfil «cucoarts» (no hay llaves aquí) y solo
 * se llama cuando en el panel se abre «Subir a internet». Todo pasa por «correr», que las pruebas reemplazan. */

const fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');
const { DynamoStore, conModo } = require('../store');
const { ErrorTienda } = require('../lib');

const correrAws = (perfil, region, binario) => (args) => new Promise((ok, mal) => execFile(binario, [...args, '--profile', perfil, '--region', region, '--output', 'json'],
  { encoding: 'utf8', timeout: 600000, maxBuffer: 256 * 1024 * 1024, windowsHide: true, env: { ...process.env, PYTHONUTF8: '1', AWS_CLI_FILE_ENCODING: 'UTF-8' } },
  (e, salida, error) => (e ? mal(Object.assign(new Error(String(error || e.message).slice(0, 2000)), { sinCli: e.code === 'ENOENT' })) : ok(salida))));

/* DynamoStore sobre el CLI: mismas entradas y salidas que el SDK, sin instalar nada. */
function sdkCli(correr) {
  const comando = (op) => class { constructor(i) { this.i = i; this.op = op; } };
  return {
    GetItemCommand: comando('get-item'), QueryCommand: comando('query'), UpdateItemCommand: comando('update-item'), TransactWriteItemsCommand: comando('transact-write-items'),
    DynamoDBClient: class {
      async send({ op, i }) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuco-ddb-')), f = path.join(dir, 'in.json');
        fs.writeFileSync(f, JSON.stringify(i));
        try {
          const s = await correr(['dynamodb', op, '--cli-input-json', 'file://' + f.replace(/\\/g, '/')]);
          return s.trim() ? JSON.parse(s) : {};
        } catch (e) {
          if (!/TransactionCanceledException/.test(e.message)) throw e;
          const r = (e.message.match(/\[([^\]]*)\]/) || [])[1] || '';
          throw Object.assign(new Error('cancelada'), { name: 'TransactionCanceledException', CancellationReasons: r.split(',').map((c) => ({ Code: c.trim() })) });
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      }
    },
  };
}

function crearNube({ perfil = 'cucoarts', region = 'us-east-2', funcion = 'dev-tiendaEstado-lambda', binario = 'aws', correr = correrAws(perfil, region, binario) } = {}) {
  let bucket = null;
  const b = () => { if (!bucket) throw new Error('falta consultar la configuración'); return bucket; };
  const temporal = async (usar) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuco-s3-'));
    try { return await usar(path.join(dir, 'f')); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  };
  const subir = async (llave, archivo, tipo, cache, soloNuevo) => {
    try { await correr(['s3api', 'put-object', '--bucket', b(), '--key', llave, '--body', archivo, '--content-type', tipo, '--cache-control', cache, ...(soloNuevo ? ['--if-none-match', '*'] : [])]); }
    catch (e) { if (!(soloNuevo && /PreconditionFailed/.test(e.message))) throw e; }
  };

  return {
    /* lo que está publicado: modo, tabla y bucket salen de la propia función en AWS */
    async configuracion() {
      let v;
      try { v = (JSON.parse(await correr(['lambda', 'get-function-configuration', '--function-name', funcion])).Environment || {}).Variables || {}; }
      catch (e) { throw new ErrorTienda(e.sinCli ? 'sin_cli' : /ResourceNotFound/.test(e.message) ? 'sin_backend' : 'sin_aws', 502); }
      if (!v.CATALOGO_BUCKET || !v.TIENDA_TABLE) throw new ErrorTienda('sin_backend', 409);   // el servidor publicado aún no lee el catálogo del panel
      bucket = v.CATALOGO_BUCKET;
      return { modo: v.TIENDA_MODO === 'real' ? 'real' : 'prueba', tabla: v.TIENDA_TABLE, bucket };
    },
    store: (tabla, modo) => conModo(new DynamoStore(tabla, sdkCli(correr), region), modo),
    leer: (llave) => temporal(async (f) => {
      try { await correr(['s3api', 'get-object', '--bucket', b(), '--key', llave, f]); }
      catch (e) { if (/NoSuchKey/.test(e.message)) return null; throw e; }
      return fs.readFileSync(f, 'utf8');
    }),
    escribir: (llave, texto, tipo, cache) => temporal(async (f) => { fs.writeFileSync(f, texto); await subir(llave, f, tipo, cache); }),
    subir,
    async listar(prefijo) {
      const s = await correr(['s3api', 'list-objects-v2', '--bucket', b(), '--prefix', prefijo, '--query', '{k: Contents[].Key}']);
      return (s.trim() && JSON.parse(s).k) || [];
    },
    /* fotos JPEG de los catálogos de Google y Meta: solo agrega o actualiza */
    async subirCarpeta(dir, prefijo) {
      await correr(['s3', 'sync', dir, `s3://${b()}/${prefijo}`, '--exclude', '*', '--include', '*.jpg', '--content-type', 'image/jpeg', '--cache-control', 'public, max-age=31536000, immutable', '--only-show-errors']);
    },
    /* solo dentro de su prefijo: borra ahí las páginas de obras que ya no se muestran */
    async sincronizarPaginas(dir, prefijo) {
      await correr(['s3', 'sync', dir, `s3://${b()}/${prefijo}`, '--delete', '--exclude', '*', '--include', '*.html', '--content-type', 'text/html; charset=utf-8', '--cache-control', 'public, max-age=60', '--only-show-errors']);
      await subir(prefijo + 'sitemap.xml', path.join(dir, 'sitemap.xml'), 'application/xml', 'public, max-age=60');
    },
  };
}

module.exports = { crearNube, sdkCli };

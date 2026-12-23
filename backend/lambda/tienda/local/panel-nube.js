'use strict';

/* Panel de pedidos sobre AWS (DynamoDB y SES), servido SOLO en 127.0.0.1. Es un programa aparte a propósito: server.js
 * sigue siendo 100 % local. Cada acción cambia pedidos reales de esa tabla y los avisos al comprador SE ENVÍAN.
 *
 *   node local/panel-nube.js --nube --perfil cucoarts --tabla dev-cucoarts-tienda \
 *     --url https://cucoarts.com/tienda/index.html --remitente roberto@cucoarts.com
 *
 * --modo real para ver los pedidos de verdad (debe coincidir con el modo publicado de la tienda); sin él, los de prueba.
 * --bucket cucoarts-tienda-fotos usa el catálogo que subió el panel (necesita @aws-sdk/client-s3 en la carpeta del SDK).
 * Opcionales: --region (us-east-2), --puerto (4393), --sdk <carpeta con node_modules>.
 * El SDK de AWS no está en el repo. Instalarlo fuera de él: npm i --prefix <carpeta> @aws-sdk/client-dynamodb @aws-sdk/client-sesv2
 * Las credenciales salen del perfil de AWS de esta PC; aquí no se escribe ninguna llave. */

const http = require('http'), path = require('path');
const { crearPanel } = require('./panel');
const { crearGestion } = require('../gestion');
const { crearDominio } = require('../dominio');
const { DynamoStore, conModo } = require('../store');
const { exigirModo } = require('../lib');
const { correoSES } = require('../index');

function opciones(argv) {
  const o = { region: 'us-east-2', puerto: 4393 };
  for (let i = 0; i < argv.length; i++) {
    const n = argv[i].replace(/^--/, '');
    if (n === 'nube') o.nube = true;
    else if (['perfil', 'tabla', 'url', 'remitente', 'region', 'puerto', 'sdk', 'modo', 'bucket'].includes(n) && argv[i + 1]) o[n] = argv[++i];
    else throw new Error('opción no reconocida: ' + argv[i]);
  }
  const faltan = ['nube', 'perfil', 'tabla', 'url', 'remitente'].filter((k) => !o[k]).map((k) => '--' + k);
  if (faltan.length) throw new Error('Este panel opera sobre AWS y pide decirlo todo. Falta: ' + faltan.join(' '));
  if (o.modo !== undefined) exigirModo(o.modo);
  return o;
}

/* cargar = require inyectable, para probar sin SDK y sin tocar AWS */
function crear(o, cargar) {
  const ddb = cargar('@aws-sdk/client-dynamodb'), ses = cargar('@aws-sdk/client-sesv2');
  const store = conModo(new DynamoStore(o.tabla, ddb, o.region), o.modo);
  const correo = correoSES(new ses.SESv2Client({ region: o.region }), ses.SendEmailCommand, o.remitente, o.remitente);
  const catalogo = o.catalogo || require('../catalogo.json');
  const dominio = crearDominio({ store, correo, catalogo, urlBase: o.url, avisarA: o.remitente });
  const base = `http://localhost:${o.puerto}`;
  const panel = crearPanel({ base, gestion: crearGestion({ store, catalogo, correo, dominio }), aviso: `PANEL EN LA NUBE: tabla ${o.tabla}, pedidos ${o.modo === 'real' ? 'REALES' : 'de prueba'}. Los cambios y correos son de verdad.` });
  const cuerpo = (req) => new Promise((ok, mal) => {
    const t = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > 100000) { req.destroy(); mal(new Error('grande')); } else t.push(c); });
    req.on('end', () => ok(Buffer.concat(t).toString('utf8')));
  });
  return http.createServer(async (req, res) => {
    try {
      if (req.headers.host !== `localhost:${o.puerto}` && req.headers.host !== `127.0.0.1:${o.puerto}`) { res.writeHead(403); return res.end(); }
      if (await panel(req, res, new URL(req.url, base), cuerpo)) return;
      res.writeHead(404); res.end('404');
    } catch (e) { console.log('error', e.message); if (!res.headersSent) res.writeHead(500); res.end('error'); }
  });
}

if (require.main === module) {
  try {
    const o = opciones(process.argv.slice(2));
    process.env.AWS_PROFILE = o.perfil;
    const cargar = (m) => require(o.sdk ? path.resolve(o.sdk, 'node_modules', m) : m);
    (async () => {
      if (o.bucket) {
        const s3 = cargar('@aws-sdk/client-s3');
        try {
          const r = await new s3.S3Client({ region: o.region }).send(new s3.GetObjectCommand({ Bucket: o.bucket, Key: 'catalogo/catalogo.json' }));
          o.catalogo = JSON.parse(await r.Body.transformToString());
        } catch (e) { if (e.name !== 'NoSuchKey') throw e; }
      }
      crear(o, cargar).listen(Number(o.puerto), '127.0.0.1', () => console.log(`PANEL EN LA NUBE (tabla ${o.tabla}, perfil ${o.perfil}): http://localhost:${o.puerto}/panel`));
    })().catch((e) => { console.error('No se pudo leer el catálogo publicado:', e.name); process.exit(1); });
  } catch (e) {
    console.error(e.code === 'MODULE_NOT_FOUND' ? 'Falta el SDK de AWS (ver el encabezado de este archivo): ' + e.message.split('\n')[0] : e.message);
    process.exit(1);
  }
}

module.exports = { opciones, crear };

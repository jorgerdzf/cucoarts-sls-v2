'use strict';

/* Fotos subidas en el panel. Todo queda en la carpeta del panel, nunca en el repo ni encima de las fotos que ya hay:
 *   originales/   el archivo tal como llegó (puede traer GPS: se queda en esta PC y no se sube)
 *   fotos/<w360|w540|w800|web|zoom|correo>/   lo que ve la tienda y lo que se subirá al bucket
 *   fotos.json    lista de las subidas: dirección -> medidas
 * El nombre lo pone el servidor; el nombre del archivo de quien sube no se usa. Los tamaños los hace fotos_panel.py. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { execFile } = require('child_process');
const { ErrorTienda } = require('../lib');

const MAX_BYTES = 30 * 1024 * 1024;
const TAMANOS = ['w360', 'w540', 'w800', 'web', 'zoom', 'correo'];
const archivo = (c, nombre) => `${nombre}.${c === 'correo' ? 'jpg' : 'webp'}`;

/* se reconoce por el contenido, no por la extensión */
function tipoDe(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 12 && b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

let python;       // se busca una vez: la variable PANEL_PYTHON, «python» o el lanzador «py»
function correr(args) {
  const candidatos = python ? [python] : [process.env.PANEL_PYTHON, 'python', 'py'].filter(Boolean);
  return new Promise((ok, mal) => {
    const intenta = (i) => {
      if (i >= candidatos.length) return mal(new ErrorTienda('sin_python', 500));
      execFile(candidatos[i], ['-I', path.join(__dirname, 'fotos_panel.py'), ...args], { encoding: 'utf8', timeout: 120000, windowsHide: true }, (e, salida) => {
        let r = null;
        try { r = JSON.parse(salida); } catch (x) { /* abajo */ }
        if (!r) return intenta(i + 1);                     // no es Python (p. ej. el acceso directo de la tienda de Windows)
        if (r.error) return r.error === 'sin_pillow' && i + 1 < candidatos.length ? intenta(i + 1) : mal(new ErrorTienda(r.error, 400));
        python = candidatos[i]; ok(r);
      });
    };
    intenta(0);
  });
}

function crearFotos(carpeta) {
  const base = path.join(carpeta, 'fotos'), registro = path.join(carpeta, 'fotos.json');
  const lista = () => (fs.existsSync(registro) ? JSON.parse(fs.readFileSync(registro, 'utf8')) : {});

  async function subir(bytes) {
    if (!bytes || !bytes.length) throw new ErrorTienda('foto_ilegible');
    if (bytes.length > MAX_BYTES) throw new ErrorTienda('foto_grande', 413);
    const tipo = tipoDe(bytes);
    if (!tipo) throw new ErrorTienda('foto_tipo', 415);
    const nombre = 'n-' + crypto.randomBytes(8).toString('hex');      // «n-»: no choca con las fotos que ya existen
    const original = path.join(carpeta, 'originales', `${nombre}.${tipo}`);
    fs.mkdirSync(path.dirname(original), { recursive: true });
    fs.writeFileSync(original, bytes, { flag: 'wx' });
    let medidas;
    try { medidas = await correr([original, base, nombre]); }
    catch (e) {
      for (const f of [original, ...TAMANOS.map((c) => path.join(base, c, archivo(c, nombre)))]) fs.rmSync(f, { force: true });
      throw e;
    }
    const foto = { u: `/fotos/v1/web/${nombre}.webp`, w: medidas.w, h: medidas.h };
    const todas = lista();                                  // leer y escribir sin await en medio: dos subidas no se pisan
    todas[foto.u] = foto;
    fs.writeFileSync(registro + '.tmp', JSON.stringify(todas, null, 1));
    fs.renameSync(registro + '.tmp', registro);
    return foto;
  }

  return { subir, lista, carpeta: base };
}

module.exports = { crearFotos, tipoDe, MAX_BYTES, TAMANOS, archivo };

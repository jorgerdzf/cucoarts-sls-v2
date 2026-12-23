'use strict';

/* Panel de pedidos, SOLO LOCAL (el servidor escucha en 127.0.0.1). Muestra datos de compradores: nunca se publica.
 * Contra otra página abierta en el navegador: sin CORS, JSON y encabezado propio obligatorios, y se revisa el origen. */

const fs = require('fs'), path = require('path');
const { ErrorTienda } = require('../lib');

function crearPanel({ gestion, base, aviso = '' }) {
  const archivos = { '/panel': ['panel.html', 'text/html; charset=utf-8'], '/panel/app.js': ['panel-app.js', 'text/javascript; charset=utf-8'] };
  const acciones = {
    confirmarPago: (b) => gestion.confirmarPago(b.id),
    liberarApartado: (b) => gestion.liberarApartado(b.id),
    avanzar: (b) => gestion.avanzar(b.id, { guia: b.guia, aviso: b.aviso !== false, de: b.de }),
    regresar: (b) => gestion.regresar(b.id),
    guia: (b) => gestion.guardarGuia(b.id, b.guia),
    cerrar: (b) => gestion.cerrar(b.id, b.estado, { aviso: b.aviso !== false }),
    devolver: (b) => gestion.devolver(b.id),
    envio: (b) => gestion.envioFinal(b.id, b),
    marco: (b) => gestion.cotizarMarco(b.id, b),
    sala: (b) => gestion.venderEnSala(b),
    anular: (b) => gestion.anularSala(b.id),
  };
  const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };

  /* true si la petición era del panel */
  return async function atender(req, res, url, leerCuerpo) {
    const a = archivos[url.pathname];
    if (a && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': a[1], 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
      let b = fs.readFileSync(path.join(__dirname, a[0]), 'utf8');
      if (aviso && url.pathname === '/panel') b = b.replace('<body>', () => '<body>\n<p role="alert" style="margin:0;padding:12px;background:#111;color:#fff;font-weight:700;text-align:center">' + aviso.replace(/[<>&]/g, ' ') + '</p>');
      res.end(b);
      return true;
    }
    if (!url.pathname.startsWith('/api/panel/')) return false;
    if (req.headers['x-panel'] !== '1' || (req.headers.origin && req.headers.origin !== base)) { json(res, 403, { ok: false }); return true; }
    const accion = url.pathname.slice('/api/panel/'.length);
    try {
      if (accion === 'resumen' && req.method === 'GET') json(res, 200, { ok: true, ...(await gestion.resumen()) });
      else if (req.method === 'POST' && Object.prototype.hasOwnProperty.call(acciones, accion) && /^application\/json/.test(req.headers['content-type'] || '')) {
        json(res, 200, { ok: true, ...(await acciones[accion](JSON.parse(await leerCuerpo(req)))) });
      } else json(res, 404, { ok: false });
    } catch (e) {
      if (e instanceof ErrorTienda) json(res, e.status, { ok: false, error: e.codigo, ...e.extra });
      else { console.log('panel', e.message); json(res, 500, { ok: false, error: 'interno' }); }
    }
    return true;
  };
}

module.exports = { crearPanel };

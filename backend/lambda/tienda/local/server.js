'use strict';

/* Servidor local de la tienda: sirve la web y ejecuta los MISMOS handlers de la Lambda con almacenamiento en archivo.
 *   node server.js <carpeta web> [carpeta de datos]      o variables TIENDA_WEB y TIENDA_DATOS
 * Llave de Stripe: STRIPE_SECRET_KEY o el parámetro SSM (solo lectura). Solo se aceptan llaves de prueba.
 * Panel de pedidos (solo esta PC): /panel. Seguimiento de ejemplo: /#/pedido/ejemplo
 * Panel de catálogo: --catalogo=<carpeta> (ver catalogo.js); entra en /catalogo, siempre con cobrador simulado. Solo consulta AWS (perfil cucoarts) al abrir «Subir a internet» en ese panel. --abrir lo abre en el navegador.
 * Sin llave, o con TIENDA_SIMULADO=1, usa el cobrador simulado. Los correos solo se escriben a correos.txt. */

const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync, execFile } = require('child_process');
const { crearHandlers } = require('../index');
const { sugerencia } = require('../direcciones');
const { MemoryStore } = require('../store');
const { crearStripe } = require('../stripe');
const { exigirLlavePrueba } = require('../lib');
const { crearSimulado } = require('./stripe-simulado');
const { crearGestion } = require('../gestion');
const { crearPanel } = require('./panel');
const { crearCatalogo, rutasCatalogo } = require('./catalogo');
const { crearNube } = require('./nube');
const { crearPublicacion } = require('./publicar_nube');
const { generar } = require('../paginas_obra');
const { leerDatos } = require('../catalogo_panel');

const PUERTO = Number(process.env.PORT) || 4391;
const BASE = `http://localhost:${PUERTO}`;
const WEB = path.resolve(process.argv[2] || process.env.TIENDA_WEB || '.');
const CAT = (process.argv.find((a) => a.startsWith('--catalogo=')) || '').slice(11);
const suelto = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : null;
const DATOS = path.resolve(suelto || process.env.TIENDA_DATOS || (CAT ? path.join(CAT, 'tienda') : path.join(os.tmpdir(), 'cucoarts-tienda')));
const PARAM = '/cucoarts/dev/tienda/';
/* Sugerencias de dirección: solo si se pide con --direcciones=<perfil de AWS>; cada búsqueda cuesta centavos. */
const PERFIL_DIR = (process.argv.find((a) => a.startsWith('--direcciones=')) || '').split('=')[1];
/* Fotos propias: --fotos=<carpeta con web/, zoom/, w360/, w540/, w800/ y correo/>. Sin esto se piden a cucoarts.com. */
const FOTOS = (process.argv.find((a) => a.startsWith('--fotos=')) || '').slice(8);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.otf': 'font/otf', '.ttf': 'font/ttf', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const geo = (operacion, params) => new Promise((ok, mal) => execFile('aws',
  ['geo-places', operacion, '--cli-input-json', JSON.stringify(params), '--output', 'json', '--profile', PERFIL_DIR, '--region', 'us-east-2'],
  { encoding: 'utf8', timeout: 15000, env: { ...process.env, PYTHONUTF8: '1', AWS_CLI_FILE_ENCODING: 'UTF-8' } },
  (e, salida) => (e ? mal(new Error('direcciones: no respondió AWS')) : ok(JSON.parse(salida)))));
const proveedorDirecciones = PERFIL_DIR && {
  buscar: async (params) => ((await geo('autocomplete', params)).ResultItems || []).map(sugerencia),
  lugar: async (id) => ((await geo('get-place', { PlaceId: id, IntendedUse: 'Storage', Language: 'es' })).Address || {}).Label,
};

/* El valor nunca se imprime ni se guarda. null = no existe o no hay acceso. */
function deSSM(nombre) {
  try {
    return execFileSync('aws', ['ssm', 'get-parameter', '--name', PARAM + nombre, '--with-decryption', '--query', 'Parameter.Value', '--output', 'text', '--profile', 'cucoarts', '--region', 'us-east-2'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 }).trim() || null;
  } catch (e) {
    const causa = /ParameterNotFound/.test(e.stderr || '') ? 'no existe' : 'no se pudo leer';
    console.log(`SSM ${PARAM}${nombre}: ${causa}`);
    return null;
  }
}

const simular = process.env.TIENDA_SIMULADO === '1' || !!CAT;
const llave = simular ? null : process.env.STRIPE_SECRET_KEY || deSSM('stripe-secret-key');
if (llave) exigirLlavePrueba(llave);        // una llave real detiene el arranque; no se cae al simulador en silencio
const stripe = llave ? crearStripe(llave) : crearSimulado({ archivo: path.join(DATOS, 'sesiones-simuladas.json'), urlPagina: (id) => `${BASE}/simulado/pagar/${id}` });
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || (llave ? deSSM('stripe-webhook-secret') : null) || 'whsec_local_' + crypto.randomBytes(16).toString('hex');

fs.mkdirSync(DATOS, { recursive: true });
const correo = { async enviar({ para, asunto, texto, html }) { if (html) fs.writeFileSync(path.join(DATOS, 'ultimo-correo.html'), html); fs.appendFileSync(path.join(DATOS, 'correos.txt'), `\n===== ${new Date().toISOString()} (no enviado, solo archivo)\nPara: ${para}\nAsunto: ${asunto}\n\n${texto}\n`); } };

const store = new MemoryStore(path.join(DATOS, 'tienda.json'));
const catPanel = CAT && crearCatalogo({ carpeta: path.resolve(CAT), datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, '../catalogo.json'), store });
const catalogo = catPanel ? catPanel.catalogo : require('../catalogo.json');
const h = crearHandlers({
  store, stripe, correo, webhookSecret,
  catalogo, urlBase: (process.env.TIENDA_PUBLICA || BASE) + '/tienda/index.html', avisarA: 'aviso-interno@example.com', origen: BASE, mostrarEnlace: true, proveedorDirecciones,
  datosTransferencia: 'Banco: BANCO DE PRUEBA|CLABE: 000000000000000000|A nombre de: DATOS FICTICIOS',
});

const RUTAS = { 'GET /api/tienda/estado': h.estado, 'POST /api/tienda/direcciones': h.direcciones, 'POST /api/tienda/direcciones/elegir': h.direccionElegir, 'POST /api/tienda/cotizar': h.cotizar, 'POST /api/tienda/checkout': h.checkout,
  'POST /api/tienda/cancelar': h.cancelar, 'GET /api/tienda/sesion': h.sesion, 'POST /api/tienda/webhook': h.webhook, 'POST /api/tienda/seguimiento': h.seguimiento,
  'POST /api/tienda/cuenta/enlace': h.cuentaEnlace, 'POST /api/tienda/cuenta/entrar': h.cuentaEntrar, 'POST /api/tienda/cuenta': h.cuenta, 'POST /api/tienda/cuenta/guardar': h.cuentaGuardar, 'POST /api/tienda/cuenta/salir': h.cuentaSalir,
  'POST /api/tienda/cuenta/borrar': h.cuentaBorrar };
const panel = crearPanel({ base: BASE, gestion: crearGestion({ store, catalogo, correo, dominio: h.dominio }) });
const panelCat = catPanel && rutasCatalogo({ panel: catPanel, base: BASE, publicacion: crearPublicacion({ carpeta: path.resolve(CAT), datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, '../catalogo.json'), nube: crearNube() }) });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mxn = (centavos) => '$' + (centavos / 100).toLocaleString('en-US') + ' MXN';

function paginaPago(id) {
  const s = stripe.ver(id), p = s.params;
  const lineas = p.line_items.map((l) => `<li><span>${esc(l.price_data.product_data.name)}${l.quantity > 1 ? ' x' + l.quantity : ''}</span><b>${mxn(l.price_data.unit_amount * l.quantity)}</b></li>`);
  if (p.shipping_options) lineas.push(`<li><span>${esc(p.shipping_options[0].shipping_rate_data.display_name)}</span><b>${mxn(p.shipping_options[0].shipping_rate_data.fixed_amount.amount)}</b></li>`);
  const boton = (a, t, c = '') => `<button name="accion" value="${a}" class="${c}">${t}</button>`;
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PAGO SIMULADO</title><link rel="icon" href="data:,">
<style>body{font:16px/1.45 Arial,sans-serif;margin:0;background:#fff;color:#111}header{background:repeating-linear-gradient(45deg,#F7D649,#F7D649 14px,#222 14px,#222 28px);padding:10px}header b{display:block;background:#F7D649;text-align:center;padding:10px}main{max-width:480px;margin:0 auto;padding:16px}ul{list-style:none;padding:0}li{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #ddd;padding:8px 0}button{display:block;width:100%;min-height:48px;margin-top:8px;border:2px solid #111;border-radius:999px;background:#fff;font-weight:700;font-size:16px;cursor:pointer}.p{background:#111;color:#fff}label{display:flex;gap:8px;align-items:center;min-height:44px}</style>
<header><b>PAGO SIMULADO LOCAL. Esto no es Stripe y no cobra nada.</b></header><main>
<h1>${mxn(s.amount_total)}</h1><ul>${lineas.join('')}</ul>
<p>Estado de la sesión: <b>${esc(s.status)}</b>. Vence ${esc(new Date(s.expires_at * 1000).toLocaleTimeString('es-MX'))}.</p>
<form method="post">${s.status === 'open' ? `<label><input type="checkbox" name="sinAviso" value="1"> No mandar el aviso (probar la conciliación)</label>
${boton('pagar', 'Simular pago aprobado', 'p')}${boton('volver', 'Cancelar y volver a la tienda')}${boton('expirar', 'Simular que la sesión venció')}` : boton('volver', 'Volver a la tienda')}</form></main></html>`;
}

async function accionSimulada(id, datos) {
  const s0 = stripe.ver(id), p = s0.params;
  const avisar = async (tipo, s) => { const r = await h.webhook(stripe.aviso(tipo, s, webhookSecret)); if (r.statusCode !== 200) console.log('aviso simulado rechazado', r.statusCode); };
  const accion = datos.get('accion');
  if (accion === 'pagar') {
    const s = stripe.pagar(id);
    if (!datos.get('sinAviso')) await avisar('checkout.session.completed', s);
    return p.success_url.replace('{CHECKOUT_SESSION_ID}', id);
  }
  if (accion === 'expirar') {
    const s = await stripe.expirarSesion(id);
    if (!datos.get('sinAviso')) await avisar('checkout.session.expired', s);
    return `${BASE}/#/carrito`;
  }
  return p.cancel_url;
}

const cuerpo = (req) => new Promise((ok, mal) => {
  const t = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > 100000) { req.destroy(); mal(new Error('grande')); } else t.push(c); });
  req.on('end', () => ok(Buffer.concat(t).toString('utf8')));
});

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, BASE);
    /* solo se atiende a quien pide por localhost (evita que una página ajena use este servidor) */
    if (req.headers.host !== `localhost:${PUERTO}` && req.headers.host !== `127.0.0.1:${PUERTO}`) { res.writeHead(403); return res.end(); }
    if (await panel(req, res, url, cuerpo)) return;
    if (panelCat && (await panelCat(req, res, url, cuerpo))) return;
    const fn = RUTAS[req.method + ' ' + url.pathname];
    if (fn) {
      const r = await fn({ body: req.method === 'POST' ? await cuerpo(req) : null, headers: req.headers,
        queryStringParameters: Object.fromEntries(url.searchParams), requestContext: {} });
      res.writeHead(r.statusCode, r.headers); return res.end(r.body);
    }
    const sim = url.pathname.match(/^\/simulado\/pagar\/(cs_test_sim_[0-9a-f]+)$/);
    if (sim && stripe.modo === 'simulado') {
      if (req.method === 'POST') { res.writeHead(303, { Location: await accionSimulada(sim[1], new URLSearchParams(await cuerpo(req))) }); return res.end(); }
      res.writeHead(200, { 'Content-Type': TIPOS['.html'], 'Cache-Control': 'no-store' }); return res.end(paginaPago(sim[1]));
    }
    let ruta = decodeURIComponent(url.pathname);
    const pag = ruta.match(/^(\/en)?\/tienda\/obra\/([^\/\\]+\.html|sitemap\.xml)$/);
    if (pag) {
      const texto = catPanel ? fs.readFileSync(path.join(path.resolve(CAT), pag[1] ? 'paginas-en' : 'paginas', pag[2]))     // las que dejó la última subida
        : generar(leerDatos(fs.readFileSync(path.join(WEB, 'datos.js'), 'utf8')), { lang: pag[1] ? 'en' : 'es' })[pag[2]];   // sin panel: al vuelo
      if (!texto) { res.writeHead(404); return res.end('404'); }
      res.writeHead(200, { 'Content-Type': pag[2].endsWith('.xml') ? 'application/xml' : TIPOS['.html'], 'Cache-Control': 'no-store' }); return res.end(texto);
    }
    const ingles = /^\/en\/tienda(\/|$)/.test(ruta);                       // vive junto a la carpeta de la tienda
    if (ingles && /^\/en\/tienda\/?$/.test(ruta)) ruta = '/en/tienda/index.html';
    if (ruta.startsWith('/tienda/')) ruta = ruta.slice(7);
    const foto = ruta.match(/^\/fotos\/v1\/(web|zoom|w360|w540|w800|correo)\/([\w.-]+\.(?:webp|jpg))$/);
    const propia = foto && catPanel && path.join(catPanel.carpetaFotos, foto[1], foto[2]);     // subidas en el panel
    if (propia && fs.existsSync(propia)) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(foto[2])], 'Cache-Control': 'max-age=3600' }); return res.end(fs.readFileSync(propia)); }
    if (foto && !FOTOS) { res.writeHead(302, { Location: 'https://cucoarts.com' + ruta }); return res.end(); }
    if (foto) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(foto[2])], 'Cache-Control': 'max-age=3600' }); return res.end(fs.readFileSync(path.join(FOTOS, foto[1], foto[2]))); }
    /* la cabecera del sitio (botones y menú) vive junto a la carpeta de la tienda */
    const raiz = ingles || /^\/(sitio|artistas\/sitio|menu|mty\/(img|fonts))\//.test(ruta) ? path.dirname(WEB) : WEB;
    const f = path.join(raiz, ruta === '/' ? 'index.html' : ruta);
    if (!f.startsWith(raiz + path.sep) || !TIPOS[path.extname(f)]) { res.writeHead(404); return res.end('404'); }
    let b = fs.readFileSync(catPanel && f === path.join(WEB, 'datos.js') ? catPanel.archivoDatos : f);
    /* así la web sabe que aquí hay carrito; sin esta línea se comporta como el prototipo de diseño */
    if (path.basename(f) === 'index.html') b = b.toString('utf8').replace('<head>', '<head>\n<script>window.TIENDA_API="/api/tienda"</script>\n<link rel="icon" href="data:,">');
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)], 'Cache-Control': 'no-store' });
    res.end(b);
  } catch (e) {
    if (e.code === 'ENOENT') { res.writeHead(404); return res.end('404'); }
    console.log('error', e.message); if (!res.headersSent) res.writeHead(500); res.end('error');
  }
});

const abrir = () => { if (process.argv.includes('--abrir')) execFile('cmd', ['/c', 'start', '', BASE + (CAT ? '/catalogo' : '/panel')], () => {}); };
servidor.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`Ya hay algo abierto en ${BASE}. Si es el panel, úsalo en el navegador; esta ventana se puede cerrar.`);
  abrir();
});
h.dominio.sembrar().then(() => {
  h.dominio.anonimizarDiario().catch((e) => console.log('anonimizar', e.message));
  setInterval(() => h.conciliar().catch((e) => console.log('conciliar', e.message)), 60000).unref();
  servidor.listen(PUERTO, '127.0.0.1', () => console.log(`${BASE}  cobrador: ${stripe.modo === 'simulado' ? 'SIMULADO (no es Stripe)' : 'Stripe en modo de prueba'}  datos: ${DATOS}\npanel: ${BASE}/panel${CAT ? `\ncatálogo: ${BASE}/catalogo\nNO cierres esta ventana mientras usas el panel.` : ''}`) || abrir());
});

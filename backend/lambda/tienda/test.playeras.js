'use strict';

/* Playeras: existencias por talla de principio a fin. Sin AWS ni Stripe: node test.playeras.js */

const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { MemoryStore } = require('./store');
const L = require('./lib');
const C = require('./catalogo_panel');
const { crearSimulado } = require('./local/stripe-simulado');
const { crearHandlers } = require('./index');
const { crearGestion } = require('./gestion');
const { crearCatalogo } = require('./local/catalogo');
const { crearPublicacion, K } = require('./local/publicar_nube');
const { productos, xml } = require('./local/feed');
const { generar } = require('./paginas_obra');

const WEB = path.join(__dirname, '../../../frontend/public/tienda');
const real = require('./catalogo.json');
const H = 'cuco-arts-for-art-lovers-graphic-tee-black-euro-cotton-shirt';      // sobre pedido
/* Las reglas de existencias por talla siguen ahí para cuando una playera deje de ser sobre pedido: aquí, S 0, M 2, L 1, XL 1. */
const conExistencias = (o) => { const { sobrePedido, ...x } = o; return x; };
const base = JSON.parse(JSON.stringify(real));
base.obras[H] = { ...conExistencias(base.obras[H]), tallas: { S: 0, M: 2, L: 1, XL: 1 }, unidades: 4 };
/* datos.js y catálogo de una carpeta temporal en modo existencias */
function carpetaConExistencias() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'playeras-'));
  const d = C.leerDatos(fs.readFileSync(path.join(WEB, 'datos.js'), 'utf8')), o = d.obras.find((x) => x.h === H);
  delete o.sobrePedido; Object.assign(o, { tallas: { S: 0, M: 2, L: 1, XL: 1 }, stock: 4, disp: true });
  fs.writeFileSync(path.join(dir, 'datos.js'), C.escribirDatos(d));
  fs.writeFileSync(path.join(dir, 'catalogo.json'), JSON.stringify(base));
  return { dir, datos: d };
}
const SECRETO = 'whsec_x', QUIEN = { correo: 'ana@example.com', nombre: 'Ana Prueba', telefono: '8112345678' };
const DIR = { line1: 'Calle 1', colonia: 'Centro', city: 'Guadalajara', state: 'Jalisco', postal_code: '44100', country: 'MX' };
const casos = {};
const caso = (n, f) => { casos[n] = f; };

function armar(catalogo = base) {
  const store = new MemoryStore(), stripe = crearSimulado(), correos = [];
  const h = crearHandlers({ store, stripe, catalogo, webhookSecret: SECRETO, urlBase: 'http://localhost/tienda/index.html', avisarA: 'interno@example.com', correo: { enviar: async (m) => correos.push(m) } });
  const post = async (fn, body) => { const r = await h[fn]({ body: JSON.stringify(body), headers: {}, requestContext: { http: { method: 'POST' } } }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
  const comprar = (items, extra = {}) => post('checkout', { items, envio: 'playera_nacional', contacto: QUIEN, direccion: DIR, ...extra });
  const libres = async (t) => (await store.get('PIEZA', 'p-' + H + '.' + t)).libres;
  return { store, stripe, h, post, comprar, libres, correos, g: crearGestion({ store, catalogo, correo: { enviar: async (m) => correos.push(m) }, dominio: h.dominio }) };
}

caso('cotizar pide talla, respeta existencias y no ofrece envío económico', async () => {
  const q = (items, envio = null) => L.cotizar(base, items, envio);
  assert.throws(() => q([{ h: H }]), (e) => e.codigo === 'talla');
  assert.throws(() => q([{ h: H, talla: 'XXL' }]), (e) => e.codigo === 'talla');
  assert.throws(() => q([{ h: H, talla: '__proto__' }]), (e) => e.codigo === 'talla');
  assert.throws(() => q([{ h: H, talla: 'M', q: 3 }]), (e) => e.codigo === 'cantidad');
  assert.throws(() => q([{ h: H, talla: 'M', q: 2 }, { h: H, talla: 'M' }]), (e) => e.codigo === 'cantidad');
  const c = q([{ h: H, talla: 'M', marco: true, precio: 1 }, { h: H, talla: 'L' }], 'playera_nacional');
  assert.deepStrictEqual(c.lineas.map((l) => [l.talla, l.precio, l.pieza.endsWith('.' + l.talla), l.enmarcar]), [['M', 350, true, undefined], ['L', 350, true, undefined]]);
  assert.throws(() => q([{ h: H, talla: 'M' }], 'nacional'), (e) => e.codigo === 'envio');
  const n = q([{ h: H, talla: 'M' }, { h: H, talla: 'L' }], 'playera_nacional');
  assert.strictEqual(n.total, 700 + 100);
  assert.deepStrictEqual(L.opciones(base, c.lineas, DIR), ['playera_nacional']);
  for (const postal_code of ['64000', '66000', '67300']) assert.deepStrictEqual(L.opciones(base, c.lineas, { country: 'MX', postal_code }), ['playera_local']);
  assert.strictEqual(q([{ h: H, talla: 'M' }], 'playera_local').total, 400);
  assert.deepStrictEqual(L.opciones(base, c.lineas, { recoger: true }), ['recoger', 'punto']);
  assert.deepStrictEqual(L.opciones(base, c.lineas, { country: 'US', postal_code: '78701' }), ['internacional']);
  /* mixto: manda la tarifa de la obra, sin sumar la de playera */
  const papel = Object.values(base.obras).find((o) => o.economico && !o.ubic && !o.oculta && o.unidades > 0);
  const mixto = q([{ h: H, talla: 'M' }, { h: papel.h }], 'economico');
  assert.strictEqual(mixto.envio.monto, 250);
  assert.deepStrictEqual(L.opciones(base, mixto.lineas, DIR), ['economico']);
  assert.deepStrictEqual(L.opciones(base, mixto.lineas, { country: 'MX', postal_code: '66000' }), ['domicilio_350']);
  assert.throws(() => q([{ h: H, talla: 'M' }, { h: papel.h }], 'playera_nacional'), (e) => e.codigo === 'envio');
  assert.throws(() => q([{ h: H, talla: 'M' }], 'economico'), (e) => e.codigo === 'envio');
});

caso('compra: descuenta solo esa talla; agotada no se vende; pedido y correos la dicen', async () => {
  const x = armar();
  await x.h.dominio.sembrar();
  assert.strictEqual((await x.comprar([{ h: H, talla: 'S' }])).error, 'no_disponible');
  const p = await x.comprar([{ h: H, talla: 'L' }]);
  assert.strictEqual(p.status, 200, JSON.stringify(p));
  assert.deepStrictEqual([await x.libres('L'), await x.libres('M'), await x.libres('XL')], [0, 2, 1]);
  assert.strictEqual((await x.comprar([{ h: H, talla: 'L' }])).error, 'no_disponible');
  const d = (await x.h.dominio.disponibilidad())[H];
  assert.deepStrictEqual([d.tallas.L, d.tallas.M, d.apartadas], [0, 2, ['L']]);
  const c = await x.post('cotizar', { items: [{ h: H, talla: 'L' }, { h: H, talla: 'M' }] });
  assert.deepStrictEqual(c.lineas.map((l) => [l.libres, l.estado]), [[0, 'reservada'], [2, 'disponible']]);
  const mia = await x.post('cotizar', { items: [{ h: H, talla: 'L' }], anterior: { pedido: p.pedido, token: p.token } });
  assert.strictEqual(mia.lineas[0].libres, 1);
  const ses = p.url.split('/').pop();
  const nombres = x.stripe.ver(ses).params.line_items.map((l) => l.price_data.product_data.name);
  assert.ok(nombres[0].includes('(talla L), de CUCO ARTS'), nombres[0]);
  assert.strictEqual((await x.h.webhook(x.stripe.aviso('checkout.session.completed', x.stripe.pagar(ses, { correo: QUIEN.correo }), SECRETO))).statusCode, 200);
  assert.strictEqual(await x.libres('L'), 0);
  assert.ok(x.correos.length === 2 && x.correos.every((m) => m.texto.includes('(talla L)')), x.correos.map((m) => m.texto).join());
  assert.strictEqual((await x.h.dominio.verSesion(ses)).items[0].talla, 'L');
});

caso('venta en persona y lista del panel por talla', async () => {
  const x = armar();
  await x.h.dominio.sembrar();
  const v = (await x.g.resumen()).enVenta.filter((o) => o.h.startsWith(H));
  assert.deepStrictEqual(v.map((o) => o.h.split('|')[1]).sort(), ['L', 'M', 'XL']);
  await assert.rejects(x.g.venderEnSala({ h: H }), (e) => e.codigo === 'obra_desconocida');
  await x.g.venderEnSala({ h: H + '|M', q: 2 });
  assert.deepStrictEqual([await x.libres('M'), await x.libres('L')], [0, 1]);
  await assert.rejects(x.g.venderEnSala({ h: H + '|M' }), (e) => e.codigo === 'no_disponible');
});

caso('panel de catálogo: editar existencias por talla y publicar', async () => {
  const { dir: carpeta } = carpetaConExistencias(), store = new MemoryStore();
  const panel = crearCatalogo({ carpeta, datosBase: path.join(carpeta, 'datos.js'), catalogoBase: path.join(carpeta, 'catalogo.json'), store });
  const h = crearHandlers({ store, stripe: crearSimulado(), catalogo: panel.catalogo, webhookSecret: SECRETO, urlBase: 'http://localhost/', correo: { enviar: async () => {} } });
  await h.dominio.sembrar();
  const ver = async () => (await panel.lista()).obras.find((o) => o.h === H);
  assert.deepStrictEqual((await ver()).tallas, { S: 0, M: 2, L: 1, XL: 1 });
  assert.strictEqual((await panel.guardar({ h: H, campos: { tallas: { S: '0', M: '2', L: '1', XL: '1' }, estado: 'disponible' } })).sinCambios, true);
  await assert.rejects(panel.guardar({ h: H, campos: { tallas: { M: '-1' } } }), (e) => e.codigo === 'campo');
  await assert.rejects(panel.guardar({ h: H, campos: { tallas: { ZZ: '1' } } }), (e) => e.codigo === 'campo');
  await panel.guardar({ h: H, campos: { tallas: { S: '3', M: '2', L: '0', XL: '1' } } });
  await panel.publicar();
  assert.deepStrictEqual(panel.catalogo.obras[H].tallas, { S: 3, M: 2, L: 0, XL: 1 });
  assert.strictEqual(panel.catalogo.obras[H].unidades, 6);
  assert.strictEqual((await store.get('PIEZA', 'p-' + H + '.S')).libres, 3);
  assert.strictEqual((await store.get('PIEZA', 'p-' + H + '.L')).libres, 0);
  await panel.guardar({ h: H, campos: { estado: 'vendida' } });
  await panel.publicar();
  assert.strictEqual((await ver()).estado, 'vendida');
  assert.deepStrictEqual(panel.catalogo.obras[H].tallas, { S: 0, M: 0, L: 0, XL: 0 });
  await panel.guardar({ h: H, campos: { estado: 'oculta' } });
  await panel.publicar();
  assert.strictEqual((await ver()).estado, 'oculta');
  fs.rmSync(carpeta, { recursive: true, force: true });
});

caso('subir a internet: crea una pieza por talla y no repone lo vendido', async () => {
  const { dir: carpeta, datos } = carpetaConExistencias(), store = new MemoryStore(), bucket = new Map();
  const previo = { generado: base.generado, obras: Object.fromEntries(Object.entries(base.obras).filter(([, o]) => !o.tallas)) };
  const baseVieja = path.join(carpeta, 'catalogo-viejo.json');
  fs.writeFileSync(baseVieja, JSON.stringify(previo));
  assert.ok(datos);
  const nube = { configuracion: async () => ({ tabla: 't', modo: 'prueba' }), leer: async (k) => bucket.get(k) || null, escribir: async (k, v) => { bucket.set(k, v); },
    listar: async () => [], subir: async () => {}, sincronizarPaginas: async () => {}, subirCarpeta: async () => {}, store: () => store };
  const pub = crearPublicacion({ carpeta, datosBase: path.join(WEB, 'datos.js'), catalogoBase: baseVieja, nube, feed: async () => null });
  const plan = await pub.plan();
  assert.deepStrictEqual(plan.bloqueos, []);
  await pub.aplicar({ huella: plan.huella });
  assert.strictEqual((await store.get('PIEZA', 'p-' + H + '.M')).libres, 2);
  assert.strictEqual((await store.get('PIEZA', 'p-' + H + '.S')).libres, 0);
  assert.strictEqual(await store.get('PIEZA', 'p-' + H), undefined || null);
  /* se vende la L en internet y después se sube un cambio de la M: la L no vuelve */
  await store.transact([{ update: { pk: 'PIEZA', sk: 'p-' + H + '.L' }, add: { libres: -1, vendidas: 1 } }]);
  const cat = JSON.parse(JSON.stringify(base)); cat.obras[H].tallas.M = 5; cat.obras[H].unidades = 7;
  fs.writeFileSync(path.join(carpeta, 'catalogo.json'), JSON.stringify(cat));
  const p2 = await pub.plan();
  assert.ok(p2.avisos.some((a) => a.includes('(talla L)')), p2.avisos.join());
  await pub.aplicar({ huella: p2.huella });
  assert.deepStrictEqual([(await store.get('PIEZA', 'p-' + H + '.M')).libres, (await store.get('PIEZA', 'p-' + H + '.L')).libres], [5, 0]);
  assert.ok(JSON.parse(bucket.get(K.catalogo)).obras[H].tallas);
  fs.rmSync(carpeta, { recursive: true, force: true });
});

caso('sobre pedido: tallas de cada modelo, sin tope ni descuento, con plazo en cobrador y correos', async () => {
  const tallas = Object.values(real.obras).filter((o) => o.tallas).map((o) => [o.sobrePedido, o.unidades, Object.keys(o.tallas).join()]);
  assert.strictEqual(tallas.length, 6);
  assert.deepStrictEqual(tallas.map((t) => t[2]).sort(), ['S', 'S', ...Array(4).fill('XS,S,M,L,XL,XXL')]);
  assert.ok(tallas.every((t) => t[0] === true && t[1] === 0));
  const x = armar(real);
  await x.h.dominio.sembrar();
  assert.strictEqual(await x.store.get('PIEZA', 'p-' + H + '.M') || null, null);
  assert.deepStrictEqual(await x.h.dominio.disponibilidad(), {});
  assert.throws(() => L.cotizar(real, [{ h: H, talla: 'XXXL' }], null), (e) => e.codigo === 'talla');
  const c = await x.post('cotizar', { items: [{ h: H, talla: 'XXL', q: 5 }], destino: { country: 'MX', postal_code: '44100' } });
  assert.deepStrictEqual([c.lineas[0].libres, c.total], [20, 350 * 5 + 100]);
  assert.ok(c.notas.playera_nacional.nota.includes('10 días hábiles') && !c.notas.playera_nacional.nota.includes('2 a 10'));
  for (let i = 0; i < 3; i++) assert.strictEqual((await x.comprar([{ h: H, talla: 'XS', q: 4 }])).status, 200);
  const p = await x.comprar([{ h: H, talla: 'M' }]), ses = p.url.split('/').pop(), s = x.stripe.ver(ses).params;
  assert.ok(s.line_items[0].price_data.product_data.name.includes('(talla M · sobre pedido, 10 días hábiles)'));
  assert.ok(s.custom_text.submit.message.includes('entrega en 10 días hábiles'));
  await x.h.webhook(x.stripe.aviso('checkout.session.completed', x.stripe.pagar(ses, { correo: QUIEN.correo }), SECRETO));
  assert.ok(x.correos.length === 2 && x.correos[0].texto.includes('10 días hábiles') && x.correos[0].html.includes('10 días hábiles') && !/De 2 a 10/.test(x.correos[0].texto), x.correos[0].texto);
  assert.strictEqual((await x.h.dominio.verSesion(ses)).items[0].sobrePedido, true);
  /* mixto con obra: tarifa de la obra y plazo de la playera */
  const obra = Object.values(real.obras).find((o) => !o.tallas && !o.ubic && !o.oculta && o.unidades > 0 && !o.economico);
  const m = await x.post('cotizar', { items: [{ h: H, talla: 'M' }, { h: obra.h }], destino: DIR });
  assert.deepStrictEqual([m.envio.metodo, m.envio.monto], ['nacional', 650]);
  assert.ok(m.notas.nacional.nota.includes('10 días hábiles'));
  const v = (await x.g.resumen()).enVenta.filter((o) => o.h.startsWith(H));
  assert.strictEqual(v.length, 6);
  await x.g.venderEnSala({ h: H + '|XL', q: 3 });
});

caso('panel: de sobre pedido a existencias y de regreso, y al subir', async () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'playeras-')), store = new MemoryStore(), bucket = new Map();
  const panel = crearCatalogo({ carpeta, datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, 'catalogo.json'), store });
  const ver = async () => (await panel.lista()).obras.find((o) => o.h === H);
  assert.strictEqual((await ver()).sobrePedido, true);
  await assert.rejects(panel.guardar({ h: H, campos: { estado: 'vendida' } }), (e) => e.codigo === 'campo');
  assert.strictEqual((await panel.guardar({ h: H, campos: { sobrePedido: true, estado: 'disponible' } })).sinCambios, true);
  await panel.guardar({ h: H, campos: { sobrePedido: false, tallas: { XS: '0', S: '0', M: '2', L: '1', XL: '0', XXL: '0' } } });
  await panel.publicar();
  assert.deepStrictEqual([panel.catalogo.obras[H].sobrePedido, panel.catalogo.obras[H].unidades, (await store.get('PIEZA', 'p-' + H + '.M')).libres], [undefined, 3, 2]);
  await panel.guardar({ h: H, campos: { sobrePedido: true } });
  await panel.publicar();
  assert.deepStrictEqual([panel.catalogo.obras[H].sobrePedido, panel.catalogo.obras[H].unidades, (await ver()).estado], [true, 0, 'disponible']);
  const nube = { configuracion: async () => ({ tabla: 't', modo: 'prueba' }), leer: async (k) => bucket.get(k) || null, escribir: async (k, v) => { bucket.set(k, v); },
    listar: async () => [], subir: async () => {}, sincronizarPaginas: async () => {}, subirCarpeta: async () => {}, store: () => new MemoryStore() };
  const pub = crearPublicacion({ carpeta, datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, 'catalogo.json'), nube, feed: async () => null });
  const plan = await pub.plan();
  assert.deepStrictEqual(plan.bloqueos, []);
  await pub.aplicar({ huella: plan.huella });
  assert.strictEqual(JSON.parse(bucket.get(K.catalogo)).obras[H].sobrePedido, true);
  fs.rmSync(carpeta, { recursive: true, force: true });
});

caso('páginas y catálogos de anuncios: sobre pedido, talla por producto e id del historial', () => {
  const datos = C.leerDatos(fs.readFileSync(path.join(WEB, 'datos.js'), 'utf8'));
  const ids = { [H]: '123456', 'maripeces-wearable-art-t-shirt-size-s': '999' };
  const l = productos(datos, { ids }).filter((p) => p.talla);
  assert.deepStrictEqual(l.filter((p) => p.h === H).map((p) => [p.id, p.grupo, p.talla]), ['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((t) => [t === 'M' ? '123456' : '123456-' + t, '123456', t]));
  assert.ok(l.every((p) => p.preparacion === 10 && p.envio === '100.00 MXN' && p.categoria === '212' && p.id.length <= 50));
  assert.deepStrictEqual(l.filter((p) => p.id === '999').map((p) => [p.grupo, p.talla, p.color]), [['', 'S', 'azul']]);
  assert.strictEqual(new Set(l.map((p) => p.id)).size, l.length);
  assert.ok(xml(l, 'google').includes('<g:max_handling_time>10</g:max_handling_time>') && !xml(l, 'meta').includes('handling'));
  const pag = generar(datos, { lang: 'en' })[H + '.html'];
  assert.ok(pag.includes('XS, S, M, L, XL, XXL') && pag.includes('Made to order · 10 business days') && pag.includes('schema.org/MadeToOrder'), 'página en inglés');
});

(async () => {
  let mal = 0;
  for (const [n, f] of Object.entries(casos)) {
    try { await f(); console.log('ok   ', n); } catch (e) { mal++; console.log('FALLA', n, '\n', e); }
  }
  console.log(`\n${Object.keys(casos).length - mal}/${Object.keys(casos).length} casos`);
  process.exit(mal ? 1 : 0);
})();

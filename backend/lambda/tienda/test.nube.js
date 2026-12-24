'use strict';

/* Modo real, catálogo vivo, subida a internet y páginas por obra. Sin AWS ni Stripe: node test.nube.js */

const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { MemoryStore, conModo } = require('./store');
const L = require('./lib');
const { crearStripe } = require('./stripe');
const { crearSimulado } = require('./local/stripe-simulado');
const { crearHandlers } = require('./index');
const { crearCatalogoVivo } = require('./catalogo_vivo');
const C = require('./catalogo_panel');
const { generar } = require('./paginas_obra');
const { crearPublicacion, K } = require('./local/publicar_nube');
const { crearCatalogo } = require('./local/catalogo');
const { sdkCli, crearNube } = require('./local/nube');
const { conectar, leerEnv } = require('../../../frontend/scripts/tienda-config');

const WEB = path.join(__dirname, '../../../frontend/public/tienda');
const base = require('./catalogo.json');
const casos = {};
const caso = (n, f) => { casos[n] = f; };
const falla = async (p, codigo) => assert.rejects(p, (e) => e.codigo === codigo || e.code === codigo || (console.log(e), false));

caso('la llave debe ser del modo de la tienda', () => {
  const t = 'sk_test_' + 'a'.repeat(20), v = 'sk_live_' + 'b'.repeat(20);
  assert.strictEqual(crearStripe(t).modo, 'prueba');
  assert.strictEqual(crearStripe(v, fetch, 'real').modo, 'real');
  for (const [k, m] of [[v, 'prueba'], [v, undefined], [t, 'real'], [t, 'produccion'], ['', 'real']]) {
    assert.throws(() => crearStripe(k, fetch, m), (e) => !k || !e.message.includes(k));
  }
});

const evento = (secret, livemode) => {
  const body = JSON.stringify({ id: 'evt_1', type: 'x.y', livemode, data: { object: {} } }), t = Math.floor(Date.now() / 1000);
  return { body, headers: { 'stripe-signature': `t=${t},v1=${L.firmar(body, secret, t)}` }, requestContext: { http: { method: 'POST' } } };
};

caso('un aviso del otro modo se rechaza aunque venga firmado', async () => {
  for (const modo of ['prueba', 'real']) {
    const h = crearHandlers({ modo, store: new MemoryStore(), stripe: crearSimulado({ real: modo === 'real' }), webhookSecret: 'whsec_x', catalogo: base, urlBase: 'https://cucoarts.com/tienda/index.html', correo: async () => {} });
    assert.strictEqual((await h.webhook(evento('whsec_x', modo !== 'real'))).statusCode, 400);
    assert.strictEqual((await h.webhook(evento('whsec_x', modo === 'real'))).statusCode, 200);
  }
  assert.throws(() => crearHandlers({ modo: 'real', store: new MemoryStore(), stripe: crearSimulado(), catalogo: base }));
});

caso('los datos de prueba y los reales no se ven entre sí', async () => {
  const crudo = new MemoryStore(), real = conModo(crudo, 'real');
  assert.strictEqual(conModo(crudo, 'prueba'), crudo);
  await crudo.transact([{ put: { pk: 'PIEZA', sk: 'p-a', libres: 0 } }]);
  assert.deepStrictEqual(await real.query('PIEZA'), []);
  await real.transact([{ put: { pk: 'PIEZA', sk: 'p-a', libres: 1 }, si: [['pk', 'no_existe']] }]);
  assert.strictEqual((await real.get('PIEZA', 'p-a')).pk, 'PIEZA');
  assert.strictEqual((await crudo.get('PIEZA', 'p-a')).libres, 0);
});

caso('catálogo vivo: empaquetado, publicado, caché de 30 s y fallos', async () => {
  let t = 0, resp = null, veces = 0;
  const v = crearCatalogoVivo({ base, ahora: () => t, leer: async () => { veces++; if (resp instanceof Error) throw resp; return resp; } });
  const h = Object.keys(base.obras)[0];
  await v.refrescar();
  assert.strictEqual(v.catalogo.obras[h].precio, base.obras[h].precio);
  const otro = JSON.parse(JSON.stringify(base)); otro.obras[h].precio += 100;
  resp = { texto: JSON.stringify(otro), etag: 'e1' };
  t += 1000; await v.refrescar(); assert.strictEqual(veces, 1);
  t += 60000; await v.refrescar(); assert.strictEqual(v.catalogo.obras[h].precio, base.obras[h].precio + 100);
  resp = new Error('red'); t += 60000; await v.refrescar(); assert.strictEqual(v.catalogo.obras[h].precio, base.obras[h].precio + 100);
  resp = { texto: '{"obras":{}}', etag: 'e2' }; t += 60000; await v.refrescar(); assert.strictEqual(v.catalogo.obras[h].precio, base.obras[h].precio + 100);
  await assert.rejects(crearCatalogoVivo({ base, leer: async () => { throw new Error('sin permiso'); } }).refrescar());
});

/* nube de mentira: un bucket y una tabla en memoria */
function nubeFalsa(store, modo = 'prueba') {
  const o = new Map(), orden = [];
  return {
    o, orden, paginas: {}, paginasEn: {},
    async configuracion() { return { modo, tabla: 't', bucket: 'b' }; },
    store: () => store,
    async leer(k) { return o.has(k) ? o.get(k) : null; },
    async escribir(k, t) { o.set(k, t); orden.push(k); },
    async subir(k) { if (!o.has(k)) { o.set(k, 'foto'); orden.push(k); } },
    async listar(p) { return [...o.keys()].filter((k) => k.startsWith(p)); },
    async subirCarpeta(dir, p) { for (const f of fs.readdirSync(dir)) o.set(p + f, 'jpg'); },
    async sincronizarPaginas(dir, prefijo) { this[prefijo === K.paginasEn ? 'paginasEn' : 'paginas'] = Object.fromEntries(fs.readdirSync(dir).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')])); },
  };
}

function carpetaPanel() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuco-nube-'));
  fs.copyFileSync(path.join(WEB, 'datos.js'), path.join(dir, 'datos.js'));
  fs.copyFileSync(path.join(__dirname, 'catalogo.json'), path.join(dir, 'catalogo.json'));
  return dir;
}
const editar = (dir, h, precio, unidades) => {
  const datos = C.leerDatos(fs.readFileSync(path.join(dir, 'datos.js'), 'utf8')), cat = JSON.parse(fs.readFileSync(path.join(dir, 'catalogo.json'), 'utf8'));
  const o = datos.obras.find((x) => x.h === h);
  if (precio) { o.precio = precio; cat.obras[h].precio = precio; }
  if (unidades !== undefined) { o.disp = unidades > 0 ? 1 : 0; cat.obras[h].unidades = unidades; }
  fs.writeFileSync(path.join(dir, 'datos.js'), C.escribirDatos(datos));
  fs.writeFileSync(path.join(dir, 'catalogo.json'), C.escribirCatalogo(cat));
};
const UNA = Object.values(base.obras).find((o) => o.unidades === 1 && !o.ubic && !o.oculta).h;
const armar = (modo) => {
  const dir = carpetaPanel(), store = new MemoryStore(), nube = nubeFalsa(store, modo);
  let n = 0;
  const pub = crearPublicacion({ carpeta: dir, datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, 'catalogo.json'), nube, feed: async () => ({ productos: 0 }), ahora: () => new Date(Date.UTC(2026, 11, 23, 0, 0, n++)) });
  return { dir, store, nube, pub, subir: async () => pub.aplicar({ huella: (await pub.plan()).huella }) };
};

caso('subir: plan, respaldo, catálogo, piezas y versión anterior', async () => {
  const { dir, store, nube, pub, subir } = armar();
  await subir();
  editar(dir, UNA, 9999);
  const plan = await pub.plan();
  assert.deepStrictEqual(plan.cambios.map((c) => c.h), [UNA]);
  assert.match(plan.cambios[0].cambios[0], /Precio: .* → \$9,999/);
  await falla(pub.aplicar({ huella: 'vieja' }), 'plan_cambio');
  await pub.aplicar({ huella: plan.huella });
  assert.strictEqual(JSON.parse(nube.o.get(K.catalogo)).obras[UNA].precio, 9999);
  assert.strictEqual(C.leerDatos(nube.o.get(K.datos)).obras.find((o) => o.h === UNA).precio, 9999);
  const respaldo = JSON.parse(nube.o.get(K.publicado)).respaldo;
  assert.strictEqual(JSON.parse(nube.o.get(respaldo + 'catalogo.json')).obras[UNA].precio, base.obras[UNA].precio);
  const prev = await pub.anterior();
  assert.deepStrictEqual(prev.cambios, {});
  assert.deepStrictEqual(prev.vendidas, Object.values(base.obras).filter((o) => o.unidades === 0 && !o.oculta && !o.sobrePedido).map((o) => o.h));
  assert.strictEqual((await store.get('PIEZA', 'p-' + UNA)).libres, 1);
  assert.match(nube.paginas[UNA + '.html'], /"price":9999/);
  assert.match(nube.paginasEn[UNA + '.html'], /<html lang="en">[\s\S]*"price":9999[\s\S]*>by [\s\S]*View and buy/);
  assert.match(nube.paginasEn[UNA + '.html'], /hreflang="es" href="https:\/\/cucoarts\.com\/tienda\/obra\//);
  assert.match(nube.paginasEn['sitemap.xml'], /cucoarts\.com\/en\/tienda\/obra\//);
});

caso('catálogos de Google y Meta: solo disponibles en México, sin ocultas ni prueba, id de 50, se rehacen al subir', async () => {
  const F = require('./local/feed');
  const datos = C.leerDatos(fs.readFileSync(path.join(WEB, 'datos.js'), 'utf8'));
  const [a, b, c, d] = datos.obras.filter((o) => o.disp && !o.ubic);
  b.oculta = true; c.ubic = 'París, Francia'; d.disp = false; a.t = 'Luz <&> sombra';
  datos.obras.push({ ...a, h: 'prueba-de-pago-no-comprar', t: 'Prueba de pago (no comprar)' });
  const l = F.productos(datos);
  const hs = new Set(l.map((p) => p.h));
  assert.ok(hs.has(a.h) && ![b.h, c.h, d.h, 'prueba-de-pago-no-comprar'].some((h) => hs.has(h)));
  assert.ok(l.every((p) => p.id.length <= 50) && new Set(l.map((p) => p.id)).size === l.length);
  assert.match(F.xml(l, 'google'), /Luz &lt;&amp;&gt; sombra[\s\S]*<g:availability>in_stock<\/g:availability>[\s\S]*<g:identifier_exists>no</);
  assert.match(F.xml(l, 'meta'), /<g:availability>in stock</);
  assert.deepStrictEqual(F.idsDeExportacion('id\ttitle\tlink\nshopify_MX_1_2\tx\thttps://store.cucoarts.com/products/' + a.h + '?v=1'), { [a.h]: 'shopify_MX_1_2' });

  const store = new MemoryStore(), nube = nubeFalsa(store), dir = carpetaPanel();
  const generarJpg = async (nombres, carpeta, destino) => { for (const n of nombres) fs.writeFileSync(path.join(destino, n + '.jpg'), 'x'); return new Set(nombres); };
  const pub = crearPublicacion({ carpeta: dir, datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, 'catalogo.json'), nube, feed: (x) => F.publicarFeed({ ...x, generarJpg }) });
  const r = await pub.aplicar({ huella: (await pub.plan()).huella });
  assert.ok(r.catalogos.productos > 0);
  assert.strictEqual((nube.o.get(F.LLAVES.google).match(/<item>/g) || []).length, r.catalogos.productos);
  assert.ok(nube.orden.indexOf(F.LLAVES.google) >= 0 && nube.o.has(F.LLAVES.meta));
  editar(dir, UNA, 0, 0);
  const r2 = await pub.aplicar({ huella: (await pub.plan()).huella });
  assert.strictEqual(r2.catalogos.productos, r.catalogos.productos - 1);
});

caso('subir no revive una obra vendida en internet y se detiene si la están pagando', async () => {
  const { dir, store, nube, pub, subir } = armar();
  await subir();
  const pieza = async (libres, reservadas, vendidas) => store.transact([{ update: { pk: 'PIEZA', sk: 'p-' + UNA }, set: { libres, reservadas, vendidas } }]);
  await pieza(0, 0, 1);
  editar(dir, UNA, 5000);
  let plan = await pub.plan();
  assert.strictEqual(plan.avisos.length, 1);
  await pub.aplicar({ huella: plan.huella });
  assert.strictEqual((await store.get('PIEZA', 'p-' + UNA)).libres, 0);
  assert.match(nube.paginas[UNA + '.html'], /SoldOut/);
  await pieza(0, 1, 0);
  editar(dir, UNA, 0, 0);
  plan = await pub.plan();
  assert.strictEqual(plan.bloqueos.length, 1);
  const antes = nube.o.get(K.catalogo);
  await falla(pub.aplicar({ huella: plan.huella }), 'bloqueado');
  assert.strictEqual(nube.o.get(K.catalogo), antes);
});

caso('cargar la versión anterior no revive lo vendido', async () => {
  const { dir, store, nube, pub, subir } = armar();
  const [a, b] = Object.values(base.obras).filter((o) => o.unidades === 1 && !o.ubic && !o.oculta).map((o) => o.h);
  const local = new MemoryStore();
  await local.transact(Object.values(base.obras).map((o) => ({ put: { pk: 'PIEZA', sk: o.pieza, obra: o.h, libres: o.unidades, reservadas: 0, vendidas: 0, retirada: !!o.oculta } })));
  const panel = crearCatalogo({ carpeta: dir, datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, 'catalogo.json'), store: local });
  await subir();
  await panel.guardar({ h: a, campos: { estado: 'vendida' } }); await panel.publicar();       // vendida en el panel
  await subir();
  await store.transact([{ update: { pk: 'PIEZA', sk: 'p-' + b }, set: { libres: 0, vendidas: 1 } }]);   // vendida en internet
  const previo = await pub.anterior();
  assert.ok(previo.vendidas.includes(b));
  await panel.restaurar(previo);
  const cat = () => JSON.parse(fs.readFileSync(path.join(dir, 'catalogo.json'), 'utf8')).obras;
  assert.deepStrictEqual([cat()[a].unidades, cat()[b].unidades], [0, 0]);
  await subir();
  for (const h of [a, b]) assert.strictEqual((await store.get('PIEZA', 'p-' + h)).libres, 0);
  await panel.guardar({ h: a, campos: { estado: 'disponible' } }); await panel.publicar();     // a mano sí
  assert.strictEqual(cat()[a].unidades, 1);
});

caso('datos.js bajado de internet no se ejecuta', () => {
  assert.deepStrictEqual(C.leerDatos('/* x */\r\nwindow.CUCO={"a":1};\r\n'), { a: 1 });
  for (const t of ['window.CUCO={a:process.exit()};', 'globalThis.x=1;window.CUCO={};', 'window.CUCO={};globalThis.x=1', 'window.CUCO=(globalThis.x=1)']) assert.throws(() => C.leerDatos(t));
  assert.strictEqual(globalThis.x, undefined);
});

caso('sin catálogo publicado la tienda cae al datos.js empacado', () => {
  const env = leerEnv(path.join(WEB, '../../.env.production'));
  assert.strictEqual(env.REACT_APP_TIENDA_CATALOGO, 'panel');
  const html = conectar(fs.readFileSync(path.join(WEB, 'index.html'), 'utf8'), env);
  const marca = html.match(/<script>(window\.CUCO\|\|[^\n]*?)<\/script>/)[1];
  const correr = (CUCO) => { let out = ''; new Function('window', 'document', marca)({ CUCO }, { write: (s) => { out += s; } }); return out; };
  assert.strictEqual(correr(undefined), '<script src="datos.js"></script>');
  assert.strictEqual(correr({}), '');
});

caso('subir desde otra carpeta del panel no pisa lo publicado', async () => {
  const a = armar();
  await a.subir();
  const b = crearPublicacion({ carpeta: carpetaPanel(), datosBase: path.join(WEB, 'datos.js'), catalogoBase: path.join(__dirname, 'catalogo.json'), nube: a.nube });
  assert.strictEqual((await b.plan()).bloqueos.length, 1);
});

caso('páginas por obra: noindex y sin analítica en prueba, indexables en real, texto escapado', () => {
  const datos = C.leerDatos(fs.readFileSync(path.join(WEB, 'datos.js'), 'utf8'));
  datos.obras[0].t = 'A "x" </script><b>';
  const h = datos.obras[0].h + '.html';
  const p = generar(datos)[h], r = generar(datos, { real: true });
  assert.match(p, /noindex/); assert.doesNotMatch(p, /googletagmanager/);
  assert.doesNotMatch(r[h], /noindex/); assert.match(r[h], /view_item/);
  assert.ok(!p.includes('</script><b>'));
  assert.ok(generar(datos)['🚦-alto-mx-original-painting.html']);
  assert.match(r['sitemap.xml'], /%F0%9F%9A%A6-alto/);
  const ld = JSON.parse(p.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.strictEqual(ld.offers.priceCurrency, 'MXN');
  assert.strictEqual((r['sitemap.xml'].match(/<loc>/g) || []).length, datos.obras.filter((o) => !o.oculta).length);
});

caso('la medición de compra no expone direcciones privadas', () => {
  const m = fs.readFileSync(path.join(WEB, 'medicion.html'), 'utf8');
  assert.doesNotMatch(m, /location\.(href|hash|search)|document\.(URL|referrer)/);
  assert.match(m, /send_page_view:false,page_location:"https:\/\/cucoarts\.com\/tienda\/compra"/);
  assert.match(fs.readFileSync(path.join(WEB, 'carrito.js'), 'utf8'), /r\.estado==="pagado"&&real\(\)\)medirCompra/);
});

caso('el build solo lee el catálogo del panel si se pide', () => {
  const html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  const env = { REACT_APP_API_ENDPOINT: 'https://x.test', REACT_APP_TIENDA_API_KEY: 'k' };
  assert.doesNotMatch(conectar(html, env), /fotos\/catalogo/);
  assert.match(conectar(html, { ...env, REACT_APP_TIENDA_CATALOGO: 'panel' }), /<script src="\/fotos\/catalogo\/datos\.js"><\/script>\s*<script>window\.CUCO\|\|/);
});

caso('DynamoDB por el CLI: transacción cancelada y consulta de configuración', async () => {
  const sdk = sdkCli(async () => { throw new Error('(TransactionCanceledException) Transaction cancelled [ConditionalCheckFailed, None]'); });
  await assert.rejects(new sdk.DynamoDBClient().send(new sdk.TransactWriteItemsCommand({})), (e) => e.name === 'TransactionCanceledException' && e.CancellationReasons[0].Code === 'ConditionalCheckFailed');
  const n = (salida) => crearNube({ correr: async () => salida });
  await falla(n('{"Environment":{"Variables":{}}}').configuracion(), 'sin_backend');
  assert.strictEqual((await n('{"Environment":{"Variables":{"CATALOGO_BUCKET":"b","TIENDA_TABLE":"t","TIENDA_MODO":"real"}}}').configuracion()).modo, 'real');
});

(async () => {
  let mal = 0;
  for (const [n, f] of Object.entries(casos)) {
    try { await f(); console.log('ok   ', n); } catch (e) { mal++; console.log('FALLA', n, '\n', e.stack); }
  }
  console.log(`${Object.keys(casos).length - mal}/${Object.keys(casos).length} casos`);
  process.exit(mal ? 1 : 0);
})();

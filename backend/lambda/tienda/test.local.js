'use strict';
// Prueba local sin AWS ni Stripe: node backend/lambda/tienda/test.local.js
// Corre los mismos casos dos veces: almacén en memoria y DynamoStore contra un DynamoDB imitado.

const assert = require('assert');
const L = require('./lib');
const { crearHandlers } = require('./index');
const { MemoryStore, DynamoStore, conModo, marshalItem, unmarshalItem } = require('./store');
const { crearStripe } = require('./stripe');
const { crearSimulado } = require('./local/stripe-simulado');
const { crearGestion } = require('./gestion');

/* DynamoDB imitado: interpreta las expresiones que genera store.js, para probar la traducción y no solo la memoria. */
function sdkImitado() {
  const items = new Map();
  const k = (key) => key.pk.S + '\n' + key.sk.S;
  const clase = (tipo) => class { constructor(i) { this.i = i; this.tipo = tipo; } };
  const cumple = (it, expr, names = {}, values = {}) => !expr || expr.split(' AND ').every((c) => {
    let m = c.match(/^attribute_not_exists\((#\w+)\)$/);
    if (m) return !it || it[names[m[1]]] === undefined;

    m = c.match(/^(#\w+) (=|>=) (:\w+)$/); assert(m, 'condición no entendida: ' + c);
    const a = it && it[names[m[1]]], b = unmarshalItem({ x: values[m[3]] }).x;
    if (a === undefined) return false;
    return m[2] === '=' ? unmarshalItem({ x: a }).x === b : Number(a.N) >= b;
  });
  function actualizar(it, u) {
    const [, set, add] = u.UpdateExpression.match(/^(?:SET (.*?))? ?(?:ADD (.*))?$/);
    for (const p of set ? set.split(', ') : []) { const [n, v] = p.split(' = '); it[u.ExpressionAttributeNames[n]] = u.ExpressionAttributeValues[v]; }
    for (const p of add ? add.split(', ') : []) { const [n, v] = p.split(' '); const a = u.ExpressionAttributeNames[n]; it[a] = { N: String(Number((it[a] || { N: '0' }).N) + Number(u.ExpressionAttributeValues[v].N)) }; }
    return it;
  }
  return {
    GetItemCommand: clase('get'), QueryCommand: clase('query'), UpdateItemCommand: clase('update'), TransactWriteItemsCommand: clase('tx'),
    DynamoDBClient: class {
      async send({ tipo, i }) {
        if (tipo === 'get') return { Item: items.get(k(i.Key)) };
        if (tipo === 'query') return { Items: [...items.values()].filter((x) => x.pk.S === i.ExpressionAttributeValues[':pk'].S) };
        if (tipo === 'update') { const it = items.get(k(i.Key)) || { ...i.Key }; items.set(k(i.Key), actualizar(it, i)); return { Attributes: { n: it.n } }; }
        const ops = i.TransactItems.map((t) => { const [verbo, o] = Object.entries(t)[0]; return { verbo, o, clave: k(o.Item || o.Key) }; });
        assert(ops.length <= 100 && new Set(ops.map((o) => o.clave)).size === ops.length, 'transacción que DynamoDB rechazaría');
        const motivos = ops.map(({ o, clave }) => ({ Code: cumple(items.get(clave), o.ConditionExpression, o.ExpressionAttributeNames, o.ExpressionAttributeValues) ? 'None' : 'ConditionalCheckFailed' }));
        if (motivos.some((m) => m.Code !== 'None')) { const e = new Error('cancelada'); e.name = 'TransactionCanceledException'; e.CancellationReasons = motivos; throw e; }
        for (const { verbo, o, clave } of ops) {
          if (verbo === 'Delete') items.delete(clave);
          else if (verbo === 'Put') items.set(clave, o.Item);
          else items.set(clave, actualizar(items.get(clave) || { ...o.Key }, o));
        }
        return {};
      }
    },
  };
}

const catalogo = { obras: Object.fromEntries([
  ['unica', { h: 'unica', pieza: 'p-unica', titulo: 'Única', artista: 'ana', autor: 'Ana', precio: 1800, unidades: 1, img: 'https://x/u.jpg' }],
  ['otra', { h: 'otra', pieza: 'p-otra', titulo: 'Otra', artista: 'beto', autor: 'Beto', precio: 450, unidades: 1, img: null }],
  ['grabado', { h: 'grabado', pieza: 'p-grabado', titulo: 'Grabado', artista: 'ana', autor: 'Ana', precio: 500, unidades: 3, img: null, economico: true }],
  ['ida', { h: 'ida', pieza: 'p-ida', titulo: 'Ya vendida', artista: 'ana', autor: 'Ana', precio: 900, unidades: 0, img: null }],
]) };

const SECRETO = 'whsec_prueba';
const QUIEN = { correo: 'clienta@example.com', nombre: 'Clienta Apellido', telefono: '8100000000' };
const CASA = { line1: 'Calle 1', colonia: 'Centro', city: 'Monterrey', state: 'NL', postal_code: '64000', country: 'MX' };

async function armar(nuevoStore, modo = 'prueba') {
  let t = Date.parse('2026-12-22T18:00:00Z');
  const ahora = () => new Date(t);
  const real = modo === 'real';
  const stripe = crearSimulado({ ahora, real });
  const correos = [];
  const crudo = nuevoStore(), store = conModo(crudo, modo);
  const h = crearHandlers({ modo, store: crudo, stripe, catalogo, ahora, webhookSecret: SECRETO, urlBase: 'http://localhost/', avisarA: 'interno@example.com', datosTransferencia: 'Banco: PRUEBA|CLABE: 000000000000000000',
    correo: { enviar: async (m) => correos.push(m) } });
  await h.dominio.sembrar();
  const json = (r) => ({ status: r.statusCode, ...JSON.parse(r.body) });
  const conDatos = (nombre, b) => (nombre !== 'checkout' ? b : { contacto: QUIEN, direccion: b.envio === 'internacional' ? { ...CASA, country: 'US' } : ['economico', 'nacional'].includes(b.envio) ? { ...CASA, postal_code: '03100', city: 'CDMX' } : CASA, ...b });
  const post = async (nombre, b, ip) => json(await h[nombre]({ body: JSON.stringify(conDatos(nombre, b)), requestContext: ip ? { identity: { sourceIp: ip } } : {} }));
  const comprar = (hh, extra = {}) => post('checkout', { items: [{ h: hh }], envio: 'domicilio', ...extra });
  const aviso = async (tipo, obj) => { const ev = stripe.aviso(tipo, obj, SECRETO); return { ev, ...json(await h.webhook(ev)) }; };
  const g = crearGestion({ store, catalogo, ahora, dominio: h.dominio, correo: { enviar: async (m) => correos.push(m) } });
  const vender = async (hh, envio = 'domicilio') => {
    const r = await post('checkout', { items: [{ h: hh }], envio });
    const s = stripe.pagar((await store.get('PEDIDO', r.pedido)).sesion, { correo: 'clienta@example.com', nombre: 'Clienta Apellido' });
    await aviso('checkout.session.completed', s);
    return { ...r, s };
  };
  const seguir = async (id) => post('seguimiento', { t: (await store.get('PEDIDO', id)).seguimiento });
  return {
    crudo, g, vender, seguir, h, stripe, store, correos, post, comprar, aviso, json,
    avanzar: (min) => { t += min * 60000; },
    sesion: async (pedido) => (await store.get('PEDIDO', pedido)).sesion,
    pieza: (hh) => store.get('PIEZA', 'p-' + hh),
    pedido: (id) => store.get('PEDIDO', id),
  };
}

const casos = {
  async 'inglés: el pedido guarda el idioma; Stripe, regreso y correos al comprador salen en inglés'(x) {
    const r = await x.comprar('unica', { lang: 'en' });
    const p = await x.pedido(r.pedido), s = x.stripe.ver(p.sesion).params;
    assert.strictEqual(p.lang, 'en');
    assert.strictEqual(s.locale, 'en');
    assert.match(s.line_items[0].price_data.product_data.name, / by /);
    assert.strictEqual(s.line_items[1].price_data.product_data.name, 'Home delivery, Monterrey area');
    assert.match(s.custom_text.submit.message, /business days/);
    await x.aviso('checkout.session.completed', x.stripe.pagar(p.sesion, { correo: QUIEN.correo }));
    const m = x.correos.find((c) => c.para === QUIEN.correo);
    assert.match(m.asunto, /is confirmed/); assert.match(m.html, /<html lang="en">[\s\S]*Track my artwork/); assert(!/Gracias|Pedido|Entrega/.test(m.texto + m.html));
    assert(x.correos.some((c) => c.para === 'interno@example.com' && /^Venta /.test(c.asunto)));   // lo interno sigue en español
    await x.g.avanzar(r.pedido); await x.g.avanzar(r.pedido); await x.g.avanzar(r.pedido, { guia: { paqueteria: 'DHL', numero: '1' } });
    assert.match(x.correos.at(-1).asunto, /your artwork is on its way/);
    const es = await x.comprar('otra', { lang: 'fr' });                       // solo «en» o «es»
    assert.strictEqual((await x.pedido(es.pedido)).lang, 'es');
    assert.strictEqual(x.stripe.ver((await x.pedido(es.pedido)).sesion).params.locale, 'es-419');
    await x.post('cuentaEnlace', { correo: QUIEN.correo, lang: 'en' });
    assert.match(x.correos.at(-1).asunto, /sign-in link/);
    assert.strictEqual(L.urlDe('https://cucoarts.com/tienda/index.html', 'en'), 'https://cucoarts.com/en/tienda/index.html');
    assert((await x.post('estado', {})).envios.every((e) => e.nombreEn && e.notaEn));
    const tb = await x.comprar('grabado', { lang: 'en', pago: 'transferencia' });
    assert(tb.transferencia);
    const mt = x.correos.find((c) => /how to pay your order/.test(c.asunto));
    assert.match(mt.texto, /Total to transfer[\s\S]*Reference: PED-/); assert.match(mt.html, /View my order/);
  },
  async 'transferencia: aparta, manda datos y se confirma a mano'(x) {
    const r = await x.comprar('unica', { pago: 'transferencia' });
    assert(r.transferencia && r.seguimiento && !r.url);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'pendiente_transferencia');
    assert.strictEqual((await x.pieza('unica')).reservadas, 1);
    assert(x.correos.some((m) => m.para === QUIEN.correo && /CLABE/.test(m.texto) && /Ver mi pedido/.test(m.html)));
    assert((await x.seguir(r.pedido)).transferencia.lineas.length === 2);
    x.avanzar(60); await x.h.dominio.conciliar();
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'pendiente_transferencia');
    await x.g.confirmarPago(r.pedido);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'pagado');
    assert.strictEqual((await x.pieza('unica')).vendidas, 1);
    assert(x.correos.some((m) => m.para === QUIEN.correo && /confirmamos/.test(m.asunto) && m.html));
    assert.strictEqual((await x.seguir(r.pedido)).transferencia, null);
    await assert.rejects(x.g.confirmarPago(r.pedido));
  },
  async 'transferencia: vence a las 48 h y libera la obra'(x) {
    const r = await x.comprar('unica', { pago: 'transferencia' });
    x.avanzar(48 * 60 + 1); await x.h.dominio.conciliar();
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'expirado');
    assert.strictEqual((await x.pieza('unica')).libres, 1);
  },
  async 'transferencia: liberar a mano y máximo dos apartados por correo'(x) {
    const a = await x.comprar('unica', { pago: 'transferencia' });
    await x.comprar('otra', { pago: 'transferencia' });
    assert.strictEqual((await x.comprar('grabado', { pago: 'transferencia' })).error, 'transferencias_abiertas');
    await assert.rejects(x.g.cerrar(a.pedido, 'cancelado'));
    await x.g.liberarApartado(a.pedido);
    assert.strictEqual((await x.pieza('unica')).libres, 1);
  },
  async 'el domicilio decide las entregas'(x) {
    const ver = async (destino, hh = 'unica') => (await x.post('cotizar', { items: [{ h: hh }], destino })).opciones;
    assert.deepStrictEqual(await ver(undefined), []);
    assert.deepStrictEqual(await ver({ country: 'MX', postal_code: '67154' }), ['domicilio']);
    for (const cp of ['66390', '67205']) assert.deepStrictEqual(await ver({ country: 'MX', postal_code: cp }), ['domicilio']);
    for (const cp of ['66000', '67250', '67300']) assert.deepStrictEqual(await ver({ country: 'MX', postal_code: cp }), ['domicilio_350']);
    for (const cp of ['65200', '67350']) assert.deepStrictEqual(await ver({ country: 'MX', postal_code: cp }), ['nacional']);
    assert.deepStrictEqual(await ver({ country: 'MX', postal_code: '03100' }), ['nacional']);
    assert.deepStrictEqual(await ver({ country: 'MX', postal_code: '03100' }, 'grabado'), ['economico']);
    assert.deepStrictEqual(await ver({ country: 'JP', postal_code: '1000001' }), ['internacional']);
    assert.deepStrictEqual(await ver({ recoger: true }), ['recoger', 'punto']);
    const lejos = { line1: 'Calle 2', city: 'CDMX', postal_code: '03100', country: 'MX' };
    assert.strictEqual((await x.post('checkout', { items: [{ h: 'unica' }], envio: 'domicilio', direccion: lejos })).status, 400);
    assert.strictEqual((await x.post('checkout', { items: [{ h: 'unica' }], envio: 'recoger', contacto: { correo: 'mal' } })).error, 'correo');
  },
  async 'cuenta sin contraseña: enlace de un solo uso y mis pedidos'(x) {
    await x.vender('unica');
    await x.comprar('otra');                                   // sin pagar: no debe aparecer
    assert.strictEqual((await x.post('cuenta', { sesion: 'inventada' })).status, 401);
    await x.post('cuentaEnlace', { correo: 'Clienta@example.com' });
    const token = x.correos.at(-1).texto.match(/#\/entrar\/([\w-]+)/)[1];
    assert.deepStrictEqual((await x.post('cuentaEntrar', { token })).correo, 'clienta@example.com');   // mirar no lo gasta
    const { sesion } = await x.post('cuentaEntrar', { token, confirmar: true });
    assert.strictEqual((await x.post('cuentaEntrar', { token, confirmar: true })).status, 401);
    let c = await x.post('cuenta', { sesion });
    assert.deepStrictEqual([c.correo, c.pedidos.length, c.perfil], ['clienta@example.com', 1, null]);
    await x.post('cuentaGuardar', { sesion, contacto: QUIEN, direccion: CASA });
    c = await x.post('cuenta', { sesion });
    assert.strictEqual(c.perfil.direccion.postal_code, '64000');
    await x.post('cuentaSalir', { sesion });
    assert.strictEqual((await x.post('cuenta', { sesion })).status, 401);
  },
  async 'envío económico: solo papel sin marco'(x) {
    const r = await x.vender('grabado', 'economico');
    assert.strictEqual(r.s.amount_total, 75000);
    for (const items of [[{ h: 'unica' }], [{ h: 'grabado', marco: true }], [{ h: 'grabado' }, { h: 'unica' }]]) {
      assert.strictEqual((await x.post('checkout', { items, envio: 'economico' })).status, 400);
    }
  },
  async 'domicilio local y DHL son tarifas fijas'(x) {
    for (const [envio, total] of [['domicilio', 200000], ['nacional', 245000]]) {
      const r = await x.vender(envio === 'nacional' ? 'otra' : 'unica', envio);
      assert.strictEqual(r.s.amount_total, envio === 'nacional' ? 45000 + 65000 : total);
      assert.strictEqual((await x.seguir(r.pedido)).envio.porConfirmar, false);
    }
  },
  async 'enmarcado: se anota sin cobrarse y luego se cotiza'(x) {
    const r = await x.post('checkout', { items: [{ h: 'unica', marco: true }], envio: 'recoger' });
    const s = x.stripe.pagar(await x.sesion(r.pedido), { correo: 'clienta@example.com', nombre: 'Clienta' });
    assert.strictEqual(s.amount_total, 180000);
    await assert.rejects(() => x.g.cotizarMarco(r.pedido, { monto: 900 }), /cambio/);   // sin pago no se cotiza
    await x.aviso('checkout.session.completed', s);
    assert.strictEqual((await x.seguir(r.pedido)).enmarcado.estado, 'por_cotizar');
    await assert.rejects(() => x.g.cotizarMarco(r.pedido, { monto: 0 }), /monto/);
    assert.strictEqual((await x.g.cotizarMarco(r.pedido, { monto: 900 })).avisado, true);
    assert(x.correos.some((m) => /enmarcado/.test(m.asunto) && /900/.test(m.texto)));
    assert.strictEqual((await x.g.cotizarMarco(r.pedido, { monto: 900, cobrado: true })).avisado, false);
    assert.deepStrictEqual((await x.seguir(r.pedido)).enmarcado, { estado: 'cobrado', precio: 900 });
  },
  async 'dos compradores, una pieza única: solo entra uno'(x) {
    const r = await Promise.all([x.comprar('unica'), x.comprar('unica')]);
    assert.deepStrictEqual(r.map((a) => a.status).sort(), [200, 409]);
    assert.deepStrictEqual(r.find((a) => a.status === 409).items, ['unica']);
    const p = await x.pieza('unica'); assert.deepStrictEqual([p.libres, p.reservadas, p.vendidas], [0, 1, 0]);
    assert.strictEqual((await x.store.query('PEDIDO')).length, 1);
  },
  async 'carrito con una pieza ocupada: no aparta ninguna'(x) {
    await x.comprar('unica');
    const r = await x.post('checkout', { items: [{ h: 'otra' }, { h: 'unica' }], envio: 'recoger' });
    assert.strictEqual(r.status, 409); assert.strictEqual((await x.pieza('otra')).libres, 1);
  },
  async 'pago completado: pedido pagado, pieza vendida, dos correos'(x) {
    const r = await x.comprar('unica', { ref: 'qr-sala' });
    const s = x.stripe.pagar(await x.sesion(r.pedido), { correo: 'clienta@example.com', nombre: 'Clienta' });
    assert.strictEqual(s.amount_total, 200000);                                    // 1800 + 200 de envío
    assert.strictEqual((await x.aviso('checkout.session.completed', s)).status, 200);
    const p = await x.pedido(r.pedido); assert.strictEqual(p.estado, 'pagado'); assert.strictEqual(p.canal, 'qr_sala');
    assert.deepStrictEqual(p.items[0].reparto, [{ beneficiario: 'cuco', porcentaje: 30 }, { beneficiario: 'artista:ana', porcentaje: 70 }]);
    assert.strictEqual(p.cliente.direccion.country, 'MX');
    const i = await x.pieza('unica'); assert.deepStrictEqual([i.libres, i.reservadas, i.vendidas], [0, 0, 1]);
    assert.deepStrictEqual(x.correos.map((c) => c.para), ['clienta@example.com', 'interno@example.com']);
    assert(/artista:ana: \$1,260 MXN/.test(x.correos[1].texto), x.correos[1].texto);
    assert.strictEqual((await x.store.query('CORREO')).length, 0);
    for (const pk of ['PEDIDO', 'PIEZA', 'PI', 'SES']) assert((await x.store.query(pk)).every((i) => i.expira === undefined), 'TTL borraría ' + pk);
    for (const pk of ['EVT']) assert((await x.store.query(pk)).every((i) => i.expira > 0));
    assert.strictEqual((await x.comprar('unica')).status, 409);                    // pieza vendida
    assert.strictEqual((await x.json(await x.h.estado())).disponibilidad.unica.estado, 'vendida');
  },
  async 'pieza que ya venía vendida en el catálogo'(x) {
    const r = await x.comprar('ida'); assert.strictEqual(r.status, 409); assert.strictEqual(r.error, 'no_disponible');
  },
  async 'aviso repetido y dos avisos a la vez: se cumple una sola vez'(x) {
    const r = await x.comprar('unica');
    const s = x.stripe.pagar(await x.sesion(r.pedido));
    const ev = x.stripe.aviso('checkout.session.completed', s, SECRETO);
    const otro = x.stripe.aviso('checkout.session.completed', s, SECRETO);         // otro id, mismo pago
    const a = await Promise.all([x.h.webhook(ev), x.h.webhook(ev), x.h.webhook(otro)]);
    assert(a.every((v) => v.statusCode === 200));
    assert.strictEqual(x.json(await x.h.webhook(ev)).duplicado, true);
    assert.strictEqual((await x.pieza('unica')).vendidas, 1);
    assert.strictEqual(x.correos.length, 2);
  },
  async 'firma inválida, cuerpo alterado, aviso viejo o sin firma: 400 y nada cambia'(x) {
    const r = await x.comprar('unica');
    const s = x.stripe.pagar(await x.sesion(r.pedido));
    const bueno = x.stripe.aviso('checkout.session.completed', s, SECRETO);
    const malos = [
      x.stripe.aviso('checkout.session.completed', s, 'whsec_otro'),
      { ...bueno, body: bueno.body.replace('"paid"', '"paid" ') },
      { ...bueno, headers: {} },
      { body: bueno.body, headers: { 'stripe-signature': L.firmar(bueno.body, SECRETO, Math.floor(Date.parse('2026-12-22T17:00:00Z') / 1000)) } },
    ];
    for (const m of malos) assert.strictEqual((await x.h.webhook(m)).statusCode, 400);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'pendiente_pago');
    const b64 = { body: Buffer.from(bueno.body).toString('base64'), isBase64Encoded: true, headers: bueno.headers };
    assert.strictEqual((await x.h.webhook(b64)).statusCode, 200);                  // así puede llegar por la URL de función
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'pagado');
  },
  async 'sesión expirada: se libera y otra persona puede comprar'(x) {
    const r = await x.comprar('unica');
    const s = await x.stripe.expirarSesion(await x.sesion(r.pedido));
    await x.aviso('checkout.session.expired', s);
    await x.aviso('checkout.session.expired', s);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'expirado');
    const p = await x.pieza('unica'); assert.deepStrictEqual([p.libres, p.reservadas], [1, 0]);
    assert.strictEqual((await x.comprar('unica')).status, 200);
  },
  async 'precio y datos manipulados desde el navegador se ignoran'(x) {
    const r = await x.post('checkout', { items: [{ h: 'unica', precio: 1, price: 1, titulo: 'gratis' }], envio: 'domicilio', total: 1, envioMonto: 0 });
    const s = x.stripe.ver(await x.sesion(r.pedido));
    assert.strictEqual(s.amount_total, 200000);
    assert.strictEqual(s.params.line_items[0].price_data.unit_amount, 180000);
    assert.deepStrictEqual(s.params.allowed_payment_method_types, ['card']);
    for (const malo of [{ items: [{ h: 'unica', q: -1 }] }, { items: [{ h: 'unica', q: 0.5 }] }, { items: [{ h: 'no-existe' }] }, { items: [{ h: '__proto__' }] }, { items: [] }, { items: [{ h: 'otra' }], envio: 'gratis' }]) {
      assert.strictEqual((await x.post('checkout', { envio: 'recoger', ...malo })).status, 400, JSON.stringify(malo));
    }
    assert.strictEqual((await x.post('checkout', { items: [{ h: 'otra', q: 1 }, { h: 'otra', q: 1 }], envio: 'recoger' })).status, 409);
  },
  async 'importe cobrado distinto al del pedido: queda en revisión'(x) {
    const r = await x.comprar('unica');
    const s = x.stripe.pagar(await x.sesion(r.pedido));
    await x.aviso('checkout.session.completed', { ...s, amount_total: 100 });
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'revisar');
    assert(/REVISAR/.test(x.correos[0].asunto)); assert.strictEqual((await x.pieza('unica')).libres, 0);
  },
  async 'aviso de otra integración: se ignora'(x) {
    assert.strictEqual((await x.aviso('checkout.session.completed', { id: 'cs_test_ajena', payment_status: 'paid', metadata: {} })).status, 200);
    assert.strictEqual(x.correos.length, 0);
  },
  async 'sin aviso: se confirma al regresar, sin datos personales'(x) {
    const r = await x.comprar('unica');
    const id = await x.sesion(r.pedido);
    const ver = async () => x.json(await x.h.sesion({ queryStringParameters: { session_id: id } }));
    assert.strictEqual((await ver()).estado, 'pendiente_pago');                    // visitar la página no marca pagado
    x.stripe.pagar(id);
    const v = await ver(); assert.strictEqual(v.estado, 'pagado'); assert(!v.cliente && !JSON.stringify(v).includes('@'));
    assert.strictEqual((await x.pieza('unica')).vendidas, 1);
  },
  async 'sin aviso y sin regreso: la conciliación cumple o libera'(x) {
    const a = await x.comprar('unica'), b = await x.comprar('otra');
    x.stripe.pagar(await x.sesion(a.pedido));
    x.avanzar(36);
    const res = await x.h.conciliar();
    assert.strictEqual(res.errores, 0);
    assert.strictEqual((await x.pedido(a.pedido)).estado, 'pagado');
    assert.strictEqual((await x.pedido(b.pedido)).estado, 'expirado');
    assert.strictEqual((await x.pieza('otra')).libres, 1);
  },
  async 'reserva vencida sin aviso: el siguiente comprador la recupera'(x) {
    await x.comprar('unica'); x.avanzar(36);
    assert.strictEqual((await x.comprar('unica')).status, 200);
  },
  async 'Stripe no responde al conciliar: la reserva no se suelta'(x) {
    const r = await x.comprar('unica'); x.avanzar(120);
    const leer = x.stripe.leerSesion; x.stripe.leerSesion = async () => { throw new Error('sin red'); };
    const res = await x.h.conciliar(); x.stripe.leerSesion = leer;
    assert.strictEqual(res.errores, 1); assert.strictEqual((await x.pedido(r.pedido)).estado, 'pendiente_pago');
    assert.strictEqual((await x.pieza('unica')).libres, 0);
  },
  async 'cancelar pide la clave del comprador y expira la sesión'(x) {
    const r = await x.comprar('unica');
    assert.strictEqual((await x.post('cancelar', { pedido: r.pedido, token: 'x' })).status, 404);
    assert.strictEqual((await x.post('cancelar', { pedido: r.pedido, token: r.token })).estado, 'cancelado');
    assert.strictEqual(x.stripe.ver(await x.sesion(r.pedido)).status, 'expired');
    assert.strictEqual((await x.pieza('unica')).libres, 1);
  },
  async 'cancelar un pago ya hecho no libera: lo cumple'(x) {
    const r = await x.comprar('unica'); x.stripe.pagar(await x.sesion(r.pedido));
    assert.strictEqual((await x.post('cancelar', { pedido: r.pedido, token: r.token })).estado, 'pagado');
    assert.strictEqual((await x.pieza('unica')).vendidas, 1);
  },
  async 'volver a pagar libera la sesión anterior y el carrito no se bloquea solo'(x) {
    const r = await x.comprar('unica'), anterior = { pedido: r.pedido, token: r.token };
    const c = await x.post('cotizar', { items: [{ h: 'unica' }], envio: 'recoger', anterior });
    assert.strictEqual(c.lineas[0].libres, 1); assert.strictEqual(c.pendiente, true);
    assert.strictEqual((await x.post('cotizar', { items: [{ h: 'unica' }], envio: 'recoger' })).lineas[0].estado, 'reservada');
    assert.strictEqual((await x.comprar('unica', { anterior })).status, 200);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'cancelado');
  },
  async 'gráfica con 3 unidades: se venden 3 y no 4'(x) {
    const pide = (q) => x.post('checkout', { items: [{ h: 'grabado', q }], envio: 'recoger' });
    assert.strictEqual((await pide(2)).status, 200);
    assert.strictEqual((await pide(2)).status, 409);
    assert.strictEqual((await pide(1)).status, 200);
    assert.strictEqual((await pide(1)).status, 409);
  },
  async 'el cobrador falla al crear la sesión: se libera'(x) {
    const crear = x.stripe.crearSesion; x.stripe.crearSesion = async () => { throw new Error('caído'); };
    assert.strictEqual((await x.comprar('unica')).status, 502); x.stripe.crearSesion = crear;
    assert.strictEqual((await x.pieza('unica')).libres, 1);
  },
  async 'límite de intentos por dirección'(x) {
    let ultimo;
    for (let i = 0; i < 13; i++) ultimo = await x.post('checkout', { items: [{ h: 'ida' }], envio: 'recoger' }, '10.0.0.1');
    assert.strictEqual(ultimo.status, 429);
  },
  async 'reembolso total: cambia el pedido, la pieza no vuelve sola'(x) {
    const r = await x.comprar('unica'); const s = x.stripe.pagar(await x.sesion(r.pedido));
    await x.aviso('checkout.session.completed', s);
    await x.aviso('charge.refunded', { id: 'ch_1', payment_intent: s.payment_intent, refunded: true });
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'reembolsado');
    assert.strictEqual((await x.pieza('unica')).libres, 0);
    await x.aviso('checkout.session.completed', s);                                // un aviso atrasado no lo revive
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'reembolsado');
  },
  async 'si el correo falla, la conciliación lo reintenta una vez'(x) {
    const r = await x.comprar('unica'); const s = x.stripe.pagar(await x.sesion(r.pedido));
    const push = x.correos.push.bind(x.correos); x.correos.push = () => { throw new Error('ses'); };
    await x.aviso('checkout.session.completed', s); x.correos.push = push;
    assert.strictEqual(x.correos.length, 0);
    await x.h.conciliar(); await x.h.conciliar();
    assert.strictEqual(x.correos.length, 2);
  },
};

Object.assign(casos, {
  async 'seguimiento: enlace privado, sin datos completos, con fecha en cada paso'(x) {
    const r = await x.vender('unica');
    const v = await x.seguir(r.pedido);
    assert.deepStrictEqual(v.pasos.map((p) => p.id), ['pedido', 'pagado', 'preparando', 'empacada', 'enviado', 'en_camino', 'entregado']);
    assert(v.pasos[0].fecha && v.pasos[1].fecha && v.pasos[2].fecha === null);
    assert.strictEqual(v.nombre, 'Clienta'); assert.strictEqual(v.correo, 'cl***@e***.com');
    assert(!/clienta@|Calle de prueba|\+52|Apellido/.test(JSON.stringify(v)), JSON.stringify(v));
    assert(x.correos[0].texto.includes('#/pedido/'));
    for (const t of ['', r.pedido, 'a'.repeat(32), r.token]) assert.strictEqual((await x.post('seguimiento', { t })).status, 404, t);
  },
  async 'panel: avanza paso a paso con guía y avisa al enviar'(x) {
    const r = await x.vender('unica'); const antes = x.correos.length;
    await x.g.avanzar(r.pedido); await x.g.avanzar(r.pedido);
    await assert.rejects(() => x.g.avanzar(r.pedido, { guia: { url: 'javascript:alert(1)' } }), /enlace/);
    await x.g.avanzar(r.pedido, { guia: { paqueteria: 'P', numero: '123', url: 'https://ejemplo.mx/r' } });
    assert.strictEqual(x.correos.length, antes + 1); assert(/123/.test(x.correos[antes].texto));
    await assert.rejects(() => x.g.avanzar(r.pedido, { de: 'pagado' }), /cambio/);
    await x.g.avanzar(r.pedido); await x.g.regresar(r.pedido);
    assert.strictEqual((await x.seguir(r.pedido)).pasos.find((p) => p.id === 'en_camino').fecha, null);
    await x.g.avanzar(r.pedido); await x.g.avanzar(r.pedido);
    const v = await x.seguir(r.pedido); assert.strictEqual(v.estado, 'entregado'); assert.strictEqual(v.guia.numero, '123'); assert(v.pasos.every((p) => p.fecha));
    await assert.rejects(() => x.g.avanzar(r.pedido), /cambio/);
  },
  async 'recoger: recorrido con «lista para recoger», sin envío'(x) {
    const r = await x.vender('unica', 'recoger');
    for (let i = 0; i < 3; i++) await x.g.avanzar(r.pedido);
    const v = await x.seguir(r.pedido);
    assert.strictEqual(v.estado, 'listo_recoger'); assert(!v.pasos.some((p) => p.id === 'enviado')); assert.strictEqual(v.envio.porConfirmar, false);
  },
  async 'costo final internacional: se ve lo que falta por cobrar'(x) {
    const r = await x.vender('unica', 'internacional');
    assert.strictEqual((await x.seguir(r.pedido)).envio.porConfirmar, true);
    for (const monto of [500, 200000, 1000.5]) await assert.rejects(() => x.g.envioFinal(r.pedido, { monto }), /monto/);
    await x.g.envioFinal(r.pedido, { monto: 1350 });
    assert.strictEqual((await x.seguir(r.pedido)).envio.falta, 350);
    await x.g.envioFinal(r.pedido, { monto: 1350, cobrado: true });
    assert.strictEqual((await x.seguir(r.pedido)).envio.falta, 0);
  },
  async 'cancelado ya cobrado: un aviso atrasado no lo revive y la pieza vuelve solo una vez'(x) {
    const r = await x.vender('unica');
    await x.g.cerrar(r.pedido, 'cancelado');
    await x.aviso('checkout.session.completed', r.s);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'cancelado'); assert.strictEqual((await x.pieza('unica')).libres, 0);
    await x.g.devolver(r.pedido); await assert.rejects(() => x.g.devolver(r.pedido), /cambio/);
    await x.aviso('checkout.session.completed', r.s);
    const p = await x.pieza('unica'); assert.deepStrictEqual([p.libres, p.vendidas], [1, 0]);
  },
  async 'venta en sala: mismo inventario que la web y se puede anular'(x) {
    const enLinea = await x.comprar('otra');
    await assert.rejects(() => x.g.venderEnSala({ h: 'otra' }), /no_disponible/);
    assert(enLinea.pedido);
    const v = await x.g.venderEnSala({ h: 'unica', exposicion: 'HUSKY' });
    assert.strictEqual((await x.comprar('unica')).status, 409);
    await x.g.anularSala(v.pedido);
    assert.strictEqual((await x.pieza('unica')).libres, 1);
    await assert.rejects(() => x.g.anularSala(v.pedido), /cambio/);
  },
  async 'reparto por artista: solo ventas cobradas y vigentes'(x) {
    await x.vender('unica'); const b = await x.vender('otra'); await x.comprar('grabado');
    await x.g.venderEnSala({ h: 'grabado' });
    await x.g.cerrar(b.pedido, 'reembolsado');
    const rep = Object.fromEntries((await x.g.resumen()).reparto.map((l) => [l.beneficiario, l.parte]));
    assert.deepStrictEqual(rep, { 'artista:ana': 1610, cuco: 690 });
  },
  async 'pedido anterior sin enlace: recibe uno'(x) {
    const r = await x.vender('unica');
    const p = await x.pedido(r.pedido);
    await x.store.transact([{ del: { pk: 'SEG', sk: p.seguimiento } }]);
    const viejo = { ...p }; delete viejo.seguimiento;
    await x.store.transact([{ put: viejo }]);
    await x.h.dominio.sembrar();
    assert.strictEqual((await x.seguir(r.pedido)).estado, 'pagado');
    assert.strictEqual((await x.pieza('unica')).libres, 0);
  },
});

Object.assign(casos, {
  async 'mis pedidos se indexa solo al pagar'(x) {
    const r = await x.comprar('unica');
    const k = 'CTA#' + L.sha256(QUIEN.correo);
    assert.strictEqual((await x.store.query(k)).length, 0);
    await x.aviso('checkout.session.completed', x.stripe.pagar(await x.sesion(r.pedido)));
    assert.deepStrictEqual((await x.store.query(k)).map((i) => i.sk), [r.pedido]);
  },
  async 'anonimiza lo no pagado pasado el plazo, sin TTL y sin tocar ventas'(x) {
    const pagado = await x.vender('unica');
    const vencido = await x.comprar('otra');
    x.avanzar(36); await x.h.conciliar();
    const cancelado = await x.comprar('grabado');
    await x.post('cancelar', { pedido: cancelado.pedido, token: cancelado.token });
    const anulado = await x.vender('grabado'); await x.g.cerrar(anulado.pedido, 'cancelado');
    x.avanzar(29 * 1440); assert.strictEqual((await x.h.conciliar()).anonimizados, 0);
    assert((await x.pedido(vencido.pedido)).cliente);
    x.avanzar(2 * 1440); assert.strictEqual((await x.h.conciliar()).anonimizados, 2);
    for (const id of [vencido.pedido, cancelado.pedido]) {
      const p = await x.pedido(id); assert(p.cliente === null && p.anonimizado && p.expira === undefined);
      assert(!JSON.stringify(p).includes('example.com'));
    }
    for (const id of [pagado.pedido, anulado.pedido]) assert((await x.pedido(id)).cliente.correo);
    assert.strictEqual((await x.seguir(vencido.pedido)).correo, null);
    assert((await x.g.resumen()).pedidos.length >= 4);
  },
  async 'borrar cuenta: pide confirmación, borra perfil, sesiones e índice y conserva el pedido'(x) {
    const r = await x.vender('unica');
    const entrar = async () => {
      await x.post('cuentaEnlace', { correo: QUIEN.correo });
      const token = x.correos.at(-1).texto.match(/#\/entrar\/([\w-]+)/)[1];
      return (await x.post('cuentaEntrar', { token, confirmar: true })).sesion;
    };
    const a = await entrar(), b = await entrar();
    await x.post('cuentaGuardar', { sesion: a, contacto: QUIEN, direccion: CASA });
    assert.strictEqual((await x.post('cuentaBorrar', { sesion: a })).status, 400);
    assert.strictEqual((await x.post('cuentaBorrar', { sesion: 'inventada', confirmar: true })).status, 401);
    assert.strictEqual((await x.post('cuentaBorrar', { sesion: a, confirmar: true })).status, 200);
    for (const s of [a, b]) assert.strictEqual((await x.post('cuenta', { sesion: s })).status, 401);
    assert.strictEqual(await x.store.get('PERFIL', L.sha256(QUIEN.correo)), null);
    assert.strictEqual((await x.store.query('CTA#' + L.sha256(QUIEN.correo))).length, 0);
    assert.strictEqual((await x.pedido(r.pedido)).estado, 'pagado');
    assert.strictEqual((await x.seguir(r.pedido)).estado, 'pagado');
  },
  async 'tope diario global de correos de acceso'(x) {
    const pide = (n) => x.post('cuentaEnlace', { correo: 'p' + n + '@example.com' }, '10.0.' + n + '.1');
    for (let n = 0; n < 100; n++) assert.strictEqual((await pide(n)).status, 200);
    assert.strictEqual((await pide(100)).status, 429);
    assert.strictEqual((await pide(101)).status, 429);
    assert.strictEqual(x.correos.filter((m) => /tu enlace/.test(m.asunto)).length, 100);
    assert.strictEqual(x.correos.filter((m) => /tope diario/.test(m.asunto)).length, 1);
    x.avanzar(1440); assert.strictEqual((await pide(102)).status, 200);
  },
});

(async () => {
  console.error = () => {};                                                        // los fallos provocados ya se revisan con assert
  /* llaves: nunca una real */
  for (const mala of ['sk_live_abc', 'rk_live_abc', 'pk_test_abc', '', undefined]) assert.throws(() => crearStripe(mala), /prueba/);
  let pedido;
  const api = crearStripe('rk_test_abc123', async (url, o) => { pedido = { url, ...o }; return { ok: true, json: async () => ({ id: 'cs_1' }) }; });
  await api.crearSesion({ mode: 'payment', line_items: [{ quantity: 1, price_data: { unit_amount: 100 } }] }, 'idem1');
  assert.strictEqual(pedido.url, 'https://api.stripe.com/v1/checkout/sessions');
  assert.strictEqual(pedido.body, 'mode=payment&line_items%5B0%5D%5Bquantity%5D=1&line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=100');
  assert.strictEqual(pedido.headers['Idempotency-Key'], 'idem1');
  const falla = crearStripe('sk_test_abc', async () => ({ ok: false, status: 401, json: async () => ({ error: { type: 'invalid_request_error', message: 'Invalid API Key provided: sk_test_***abc' } }) }));
  await assert.rejects(() => falla.leerSesion('cs_1'), (e) => /401/.test(e.message) && !e.message.includes('sk_test'));

  assert(L.puedeCambiar('pagado', 'preparando') && L.puedeCambiar('empacada', 'enviado') && !L.puedeCambiar('enviado', 'pagado') && !L.puedeCambiar('preparando', 'enviado'));
  const intl = L.parametrosSesion({ pedido: { id: 'x', items: [{ titulo: 'T', artistaNombre: 'A', precio: 10, q: 1 }], envio: { metodo: 'internacional' } }, urlBase: 'u/', expira: 1 });
  assert.strictEqual(intl.line_items[1].price_data.unit_amount, 100000);
  assert(!intl.shipping_address_collection && !intl.shipping_options);
  const it = { a: 'x', n: 2, b: false, z: null, l: [{ c: 1 }] };
  assert.deepStrictEqual(unmarshalItem(marshalItem(it)), it);

  /* panel en la nube: exige decirlo todo y, con SDK imitado, lee y escribe en la tabla sin tocar AWS */
  const nube = require('./local/panel-nube');
  assert.throws(() => nube.opciones([]), /--nube/);
  assert.throws(() => nube.opciones(['--perfil', 'p', '--tabla', 't', '--url', 'u', '--remitente', 'r']), /--nube/);
  const o = { ...nube.opciones(['--nube', '--perfil', 'p', '--tabla', 't', '--url', 'https://x/', '--remitente', 'r@example.com']), puerto: 4397 };
  const imitado = sdkImitado();
  const srv = nube.crear(o, (m) => (m.endsWith('dynamodb') ? imitado : { SESv2Client: class { async send() { throw new Error('no debe enviar'); } }, SendEmailCommand: class {} }));
  await new Promise((ok) => srv.listen(o.puerto, '127.0.0.1', ok));
  const base = 'http://localhost:' + o.puerto;
  assert.strictEqual((await fetch(base + '/api/panel/resumen')).status, 403);
  assert.strictEqual((await (await fetch(base + '/api/panel/resumen', { headers: { 'x-panel': '1' } })).json()).ok, true);
  assert(/PANEL EN LA NUBE/.test(await (await fetch(base + '/panel')).text()));
  assert.strictEqual((await fetch(base + '/')).status, 404);
  srv.closeAllConnections(); srv.close();

  /* la web de la tienda no carga analítica: los enlaces privados #/pedido/ y #/entrar/ viven en la dirección */
  const fs = require('fs'), path = require('path'), web = path.join(__dirname, '../../../frontend/public/tienda');
  for (const f of fs.readdirSync(web).filter((f) => /\.(html|js)$/.test(f) && f !== 'datos.js' && f !== 'qr.js' && f !== 'medicion.html')) {   // medicion.html: ver su prueba abajo
    const s = fs.readFileSync(path.join(web, f), 'utf8');
    assert(!/googletagmanager|google-analytics|\bgtag\(|\bdataLayer\b|\bfbq\(|\bclarity\(|hotjar|sendBeacon/.test(s), 'analítica en ' + f);
    assert(![...s.matchAll(/<script[^>]+src="([^"]+)"/g)].some((m) => /^(https?:)?\/\//.test(m[1])), 'script de terceros en ' + f);
  }

  { // la conexión con la nube solo se activa si hay dirección y llave
    const { conectar } = require('../../../frontend/scripts/tienda-config');
    const html = '<head>\n<title>t</title>';
    assert.strictEqual(conectar(html, { REACT_APP_API_ENDPOINT: 'https://api.example/dev' }), null);
    const out = conectar(html, { REACT_APP_API_ENDPOINT: 'https://api.example/dev/', REACT_APP_TIENDA_API_KEY: 'llave-de-prueba' });
    assert(out.includes('window.TIENDA_API="https://api.example/dev/tienda";window.TIENDA_KEY="llave-de-prueba"'));
    for (const f of ['carrito.js', 'seguimiento.js']) assert(require('fs').readFileSync(require('path').join(__dirname, '../../../frontend/public/tienda', f), 'utf8').includes('"X-Api-Key":window.TIENDA_KEY'), 'sin llave en ' + f);
  }

  { // sugerencias de dirección: interpretar etiquetas, sin repetir y con tope por origen
    const { crearDirecciones, interpretar } = require('./direcciones');
    assert.deepStrictEqual(interpretar('Calle Miguel Hidalgo 101, García Centro, 66000 García, NL, México', 'Hidalgo 101'),
      { line1: 'Calle Miguel Hidalgo 101', colonia: 'García Centro', postal_code: '66000', city: 'García', state: 'Nuevo León' });
    assert.strictEqual(interpretar('Calle Morelos, San Roque, 67280 Juárez, NL, México', 'Morelos 200').line1, 'Calle Morelos 200');
    assert.strictEqual(interpretar('Calle Monte Morelos, Juárez, NL, México', 'Morelos 200'), null);
    const d = crearDirecciones({ store: new MemoryStore(), proveedor: {
      buscar: async () => [{ id: 'lugar-000001', etiqueta: 'Calle A 1, Centro, 64000 Monterrey, NL, México' }],
      lugar: async () => 'Calle A, Centro, 64000 Monterrey, NL, México' } });
    assert.strictEqual((await d.elegir('lugar-000001', 'Calle A 7', 'ip')).direccion.line1, 'Calle A 7');
    await assert.rejects(d.elegir('file://x', 'a', 'ip'), (e) => e.codigo === 'direccion');
    assert.strictEqual((await d.buscar('Calle A 1', 'ip')).sugerencias.length, 1);
    assert.deepStrictEqual(await d.buscar('a', 'ip'), { sugerencias: [] });
    for (let i = 1; i < 20; i++) await d.buscar('Calle A 1', 'ip');
    await assert.rejects(d.buscar('Calle A 1', 'ip'), (e) => e.status === 429);
    await assert.rejects(crearDirecciones({ store: new MemoryStore() }).buscar('Calle A 1'), (e) => e.status === 404);
  }

  { // catálogo del repo: datos.js y catalogo.json dicen lo mismo, y las obras de París no se cobran en línea
    const C = require('./catalogo_panel');
    const d = C.leerDatos(fs.readFileSync(path.join(web, 'datos.js'), 'utf8')), real = require('./catalogo.json');
    assert.deepStrictEqual(C.exportar(d, real), real);
    assert.deepStrictEqual(C.aplicar(d, require('./cambios.json')), d);
    const paris = Object.values(real.obras).filter((o) => o.ubic);
    assert.deepStrictEqual(paris.map((o) => o.titulo).sort(), ['Encuentro', 'Florecer', 'Nenúfares', 'Revelación del ser']);
    for (const o of paris) for (const envio of [null, 'domicilio', 'recoger', 'internacional']) assert.throws(() => L.cotizar(real, [{ h: o.h }], envio), (e) => e.codigo === 'cotizar_envio' && e.status === 409);
  }

  let fallos = 0, total = 0;
  for (const [nombreStore, nuevo] of [['memoria', () => new MemoryStore()], ['dynamo imitado', () => new DynamoStore('t', sdkImitado())]]) {
    for (const modo of ['prueba', 'real']) for (const [nombre, caso] of Object.entries(casos)) {
      total++;
      const tienda = modo === 'real' ? nombreStore + ' real' : nombreStore;
      try { await caso(await armar(nuevo, modo)); console.log('ok   ', tienda, '-', nombre); }
      catch (e) { fallos++; console.log('FALLA', tienda, '-', nombre, '\n', e.stack); }
    }
  }
  /* panel de catálogo: en una carpeta temporal, sin tocar el repo */
  const os = require('os');
  const { crearCatalogo, rutasCatalogo } = require('./local/catalogo');
  const C = require('./catalogo_panel');
  const obra = (h, extra = {}) => ({ h, t: h.toUpperCase(), a: 'ana', autor: null, precio: 1000, disp: true, stock: 1, tecnica: 'Óleo sobre tela', medidas: '40 × 50 cm', marco: 'opcional', hecho: 'Monterrey', imgs: [], dims: C.dimsDe('40 × 50 cm'), ...extra });
  const basePanel = { generado: '2026-12-22', artistas: { ana: { slug: 'ana', nombre: 'Ana' } }, obras: [obra('uno'), obra('dos'), obra('tres', { stock: 3 })] };
  async function panelDePrueba(nuevo) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-')), datosBase = path.join(dir, 'base.js');
    fs.writeFileSync(datosBase, C.escribirDatos(basePanel));
    const store = nuevo();
    const p = crearCatalogo({ carpeta: path.join(dir, 'p'), datosBase, catalogoBase: path.join(dir, 'no-hay.json'), store });
    const h = crearHandlers({ store, stripe: crearSimulado({}), catalogo: p.catalogo, webhookSecret: SECRETO, urlBase: 'http://localhost/', avisarA: 'i@example.com', correo: { enviar: async () => {} } });
    await h.dominio.sembrar();
    const post = async (nombre, b) => { const r = await h[nombre]({ body: JSON.stringify(b), requestContext: {} }); return { status: r.statusCode, ...JSON.parse(r.body) }; };
    const pagar = (hh) => post('checkout', { items: [{ h: hh }], envio: 'domicilio', contacto: QUIEN, direccion: CASA });
    const cambia = async (hh, campos) => { await p.guardar({ h: hh, campos }); return p.publicar(); };
    const vista = async (hh) => (await p.lista()).obras.find((o) => o.h === hh);
    return { p, store, post, pagar, cambia, vista, dir: path.join(dir, 'p'), datosBase, pieza: (hh) => store.get('PIEZA', 'p-' + hh), datos: () => C.leerDatos(fs.readFileSync(p.archivoDatos, 'utf8')) };
  }
  const casosPanel = {
    async 'borrador no cambia la tienda; publicar cambia precio y queda historial'(x) {
      await x.p.guardar({ h: 'uno', campos: { precio: '1500', t: 'Uno nuevo' } });
      assert.strictEqual(x.p.catalogo.obras.uno.precio, 1000);
      assert.strictEqual(x.datos().obras[0].precio, 1000);
      assert.strictEqual((await x.p.lista()).pendientes.length, 1);
      assert.strictEqual((await x.p.publicar()).publicadas, 1);
      assert.strictEqual((await x.post('cotizar', { items: [{ h: 'uno', precio: 1 }] })).total, 1500);
      assert.strictEqual(x.datos().obras[0].t, 'Uno nuevo');
      assert.strictEqual((await x.p.lista()).pendientes.length, 0);
      assert(/"antes":\{"t":"UNO","precio":1000\}/.test(fs.readFileSync(path.join(x.dir, 'historial.jsonl'), 'utf8')));
      await assert.rejects(x.p.publicar(), (e) => e.codigo === 'sin_cambios');
      const otro = crearCatalogo({ carpeta: x.dir, datosBase: x.datosBase, catalogoBase: 'no-hay', store: x.store });   // reabrir conserva lo publicado
      assert.strictEqual(otro.catalogo.obras.uno.precio, 1500);
    },
    async 'vendida, disponible y oculta mueven la pieza'(x) {
      await x.cambia('uno', { estado: 'vendida' });
      assert.strictEqual((await x.pieza('uno')).libres, 0);
      assert.strictEqual((await x.pagar('uno')).error, 'no_disponible');
      await x.cambia('uno', { estado: 'disponible' });
      assert.strictEqual((await x.pieza('uno')).libres, 1);
      await x.cambia('uno', { estado: 'oculta' });
      assert.strictEqual((await x.pieza('uno')).retirada, true);
      assert.strictEqual((await x.post('cotizar', { items: [{ h: 'uno' }] })).error, 'obra_desconocida');
      assert.strictEqual(x.datos().obras[0].oculta, true);
      await x.cambia('uno', { estado: 'disponible' });
      assert.strictEqual((await x.pieza('uno')).retirada, false);
      assert.strictEqual((await x.pagar('uno')).status, 200);
      await x.cambia('tres', { unidades: '2' });
      assert.strictEqual((await x.pieza('tres')).libres, 2);
    },
    async 'fuera de México: se publica y ya no se puede pagar en línea'(x) {
      await x.cambia('dos', { ubic: 'París, Francia' });
      assert.strictEqual((await x.pagar('dos')).error, 'cotizar_envio');
      assert.strictEqual((await x.pieza('dos')).libres, 1);
      await x.cambia('dos', { ubic: '' });
      assert.strictEqual((await x.pagar('dos')).status, 200);
    },
    async 'no pisa una compra: apartada o vendida mientras se editaba'(x) {
      await x.p.guardar({ h: 'uno', campos: { estado: 'vendida' } });
      await x.p.guardar({ h: 'dos', campos: { precio: 1200 } });
      assert.strictEqual((await x.pagar('uno')).status, 200);
      assert.strictEqual((await x.vista('uno')).estadoHoy, 'apartada');
      await assert.rejects(x.p.publicar(), (e) => e.codigo === 'pieza_cambio' && e.extra.obras[0] === 'UNO');
      assert.strictEqual(x.p.catalogo.obras.dos.precio, 1000);                 // no se publica a medias
      const pz = await x.pieza('uno');
      assert.strictEqual(pz.reservadas, 1); assert.strictEqual(pz.libres, 0);
      await x.p.descartar({ h: 'uno' });
      assert.strictEqual((await x.p.publicar()).publicadas, 1);
    },
    async 'una venta manda sobre la ficha: cambiar precio no la regresa a la venta'(x) {
      await x.store.transact([{ update: { pk: 'PIEZA', sk: 'p-uno' }, set: { libres: 0, vendidas: 1 } }]);
      assert.strictEqual((await x.vista('uno')).estado, 'vendida');
      await x.cambia('uno', { precio: 2000, estado: 'vendida', unidades: 0 });
      assert.strictEqual((await x.pieza('uno')).libres, 0);
    },
    async 'rechaza datos inválidos y peticiones ajenas'(x) {
      for (const campos of [{ precio: 0 }, { precio: '10.5' }, { precio: '' }, { t: '  ' }, { a: 'nadie' }, { unidades: -1 }, { marco: 'x' }, { estado: 'regalada' }])
        await assert.rejects(x.p.guardar({ h: 'uno', campos }), (e) => e.codigo === 'campo', JSON.stringify(campos));
      await assert.rejects(x.p.guardar({ h: 'nada', campos: {} }), (e) => e.codigo === 'obra_desconocida');
      assert.strictEqual((await x.p.guardar({ h: 'uno', campos: { precio: 1000, h: 'otra', disp: false } })).sinCambios, true);
      const rutas = rutasCatalogo({ panel: x.p, base: 'http://localhost:1' });
      const pide = async (headers) => { let st; await rutas({ method: 'POST', headers }, { writeHead: (s) => { st = s; }, end: () => {} }, new URL('http://localhost:1/api/catalogo/publicar'), async () => '{}'); return st; };
      assert.strictEqual(await pide({ 'content-type': 'application/json' }), 403);
      assert.strictEqual(await pide({ 'x-panel': '1', origin: 'https://mala.example', 'content-type': 'application/json' }), 403);
      assert.strictEqual(await pide({ 'x-panel': '1', 'content-type': 'text/plain' }), 404);
    },
  };
  for (const [nombreStore, nuevo] of [['memoria', () => new MemoryStore()], ['dynamo imitado', () => new DynamoStore('t', sdkImitado())]]) {
    for (const [nombre, caso] of Object.entries(casosPanel)) {
      total++;
      try { await caso(await panelDePrueba(nuevo)); console.log('ok   ', nombreStore, '- panel:', nombre); }
      catch (e) { fallos++; console.log('FALLA', nombreStore, '- panel:', nombre, '\n', e.stack); }
    }
  }
  { // alta de obras, artista nuevo y fotos (usa Python con Pillow, como el panel)
    const { execFileSync } = require('child_process');
    const { crearFotos, TAMANOS, archivo } = require('./local/fotos');
    const py = (codigo, ...args) => execFileSync(process.env.PANEL_PYTHON || 'python', ['-I', '-c', codigo, ...args], { encoding: 'utf8' });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fotos-'));
    /* foto «de celular»: horizontal en el archivo, vertical según EXIF, con GPS */
    py(`
import sys
from PIL import Image
im = Image.new('RGB', (2000, 1500), (200, 60, 30))
e = Image.Exif(); e[0x0112] = 6; e[0x8825] = {1: 'N', 2: (25.0, 40.0, 0.0)}; e[0x010F] = 'CAMARA-PRUEBA'
im.save(sys.argv[1] + '/gps.jpg', exif=e.tobytes())
Image.new('RGB', (300, 200)).save(sys.argv[1] + '/chica.jpg')
Image.new('RGBA', (900, 900), (0, 0, 0, 0)).save(sys.argv[1] + '/transparente.png')
`, tmp);
    const bytes = (n) => fs.readFileSync(path.join(tmp, n));
    const fotos = crearFotos(path.join(tmp, 'f'));
    const a = await fotos.subir(bytes('gps.jpg')), b = await fotos.subir(bytes('transparente.png'));
    assert.deepStrictEqual([a.w, a.h, b.w, b.h], [1500, 2000, 900, 900]);
    const nombre = a.u.match(/n-[0-9a-f]{16}/)[0];
    const rutas = TAMANOS.map((c) => path.join(fotos.carpeta, c, archivo(c, nombre)));
    const info = JSON.parse(py(`
import sys, json
from PIL import Image
out = []
for f in sys.argv[1:]:
    with Image.open(f) as im:
        out.append([im.size[0], im.size[1], len(im.getexif()), sorted(k for k in im.info if k in ('exif', 'xmp', 'comment'))])
print(json.dumps(out))
`, ...rutas, path.join(fotos.carpeta, 'web', archivo('web', b.u.match(/n-[0-9a-f]{16}/)[0]))));
    assert.deepStrictEqual(info.slice(0, 6).map((x) => x.slice(0, 2)), [[360, 480], [540, 720], [800, 1067], [900, 1200], [1500, 2000], [400, 533]]);
    assert(info.every((x) => x[2] === 0 && x[3].length === 0), 'metadatos: ' + JSON.stringify(info));
    assert(rutas.every((r) => !fs.readFileSync(r).includes('CAMARA-PRUEBA')));
    for (const [mala, codigo] of [[Buffer.from('<svg onload=alert(1)></svg>'), 'foto_tipo'], [bytes('chica.jpg'), 'foto_chica'], [Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(100)]), 'foto_ilegible'], [Buffer.alloc(31 * 1024 * 1024), 'foto_grande'], [Buffer.alloc(0), 'foto_ilegible']]) {
      await assert.rejects(fotos.subir(mala), (e) => e.codigo === codigo, codigo);
    }
    assert.strictEqual(fs.readdirSync(path.join(tmp, 'f', 'originales')).length, 2, 'una subida rechazada no deja archivos');
    const antes = rutas.map((r) => fs.readFileSync(r));
    assert.throws(() => execFileSync(process.env.PANEL_PYTHON || 'python', ['-I', path.join(__dirname, 'local/fotos_panel.py'), path.join(tmp, 'transparente.png'), fotos.carpeta, nombre], { stdio: 'pipe' }), (e) => /FileExistsError/.test(String(e.stderr)), 'no sobrescribe');
    assert(rutas.every((r, k) => fs.readFileSync(r).equals(antes[k])));
    total++; console.log('ok    fotos: orientación, tamaños, sin GPS, rechazos y sin sobrescribir');

    for (const [nombreStore, nuevo] of [['memoria', () => new MemoryStore()], ['dynamo imitado', () => new DynamoStore('t', sdkImitado())]]) {
      total++;
      try {
        const x = await panelDePrueba(nuevo);
        const f1 = await x.p.subirFoto(bytes('gps.jpg')), f2 = await x.p.subirFoto(bytes('transparente.png'));
        const datosObra = { t: 'Uno', precio: '2500', cat: 'pintura', tecnica: 'Óleo sobre tela', medidas: '60 × 80 cm', fotos: [f1.u, f2.u] };
        const artista = { nombre: 'Nueva Artista', ig: '@nueva.art', intro: 'Pinta.' };
        for (const [mal, codigo] of [[{ ...datosObra, fotos: [] }, 'sin_foto'], [{ ...datosObra, fotos: ['/fotos/v1/web/../../x.webp'] }, 'campo'], [{ ...datosObra, precio: 0 }, 'campo'], [{ ...datosObra, cat: '' }, 'campo']])
          await assert.rejects(x.p.guardar({ campos: mal, artistaNuevo: artista }), (e) => e.codigo === codigo, codigo);
        const r = await x.p.guardar({ campos: datosObra, artistaNuevo: artista });
        assert.strictEqual(r.h, 'uno-2');                              // «uno» ya existe: no se pisa
        assert.strictEqual(x.p.catalogo.obras['uno-2'], undefined);    // borrador: la tienda no cambia
        const otra = await x.p.guardar({ campos: { ...datosObra, t: 'Otra' }, artistaNuevo: { nombre: 'nueva artista' } });
        let l = await x.p.lista();
        assert.strictEqual(l.artistas.filter((z) => z.s === 'nueva-artista').length, 1);
        assert.strictEqual(l.pendientes.length, 2);
        await x.p.descartar({ h: otra.h });
        await x.p.guardar({ h: r.h, campos: { ...datosObra, a: 'nueva-artista', precio: 2600 } });   // editar el borrador de una obra nueva
        assert.strictEqual((await x.p.publicar()).publicadas, 1);
        const d = x.datos(), o = d.obras.find((z) => z.h === 'uno-2');
        assert.deepStrictEqual([o.a, o.precio, o.disp, o.stock, o.impresa], ['nueva-artista', 2600, true, 1, false]);
        assert.deepStrictEqual(o.imgs, [f1, f2]);
        assert.deepStrictEqual(o.dims, C.dimsDe('60 × 80 cm', f1));
        assert.strictEqual(d.artistas['nueva-artista'].ig, 'nueva.art');
        assert.strictEqual(x.p.catalogo.obras['uno-2'].img, 'https://cucoarts.com' + f1.u.replace('/web/', '/correo/').replace('.webp', '.jpg'));
        assert.strictEqual(x.p.catalogo.obras.uno.precio, 1000);
        assert.strictEqual((await x.post('cotizar', { items: [{ h: 'uno-2' }] })).total, 2600);
        assert.strictEqual((await x.pagar('uno-2')).status, 200);
        assert.strictEqual((await x.pagar('uno-2')).error, 'no_disponible');
        /* reordenar y quitar fotos, sin borrar archivos */
        await x.cambia('uno-2', { fotos: [f2.u] });
        assert.deepStrictEqual(x.datos().obras.find((z) => z.h === 'uno-2').imgs, [f2]);
        assert(fs.existsSync(path.join(x.dir, 'fotos', 'zoom', archivo('zoom', f1.u.match(/n-[0-9a-f]{16}/)[0]))));
        await assert.rejects(x.p.guardar({ h: 'uno-2', campos: { fotos: [] } }), (e) => e.codigo === 'sin_foto');
        assert.strictEqual(require('../../../infra/cloudfront/fotos').delPanel(x.dir).length, 6);
        /* reabrir el panel conserva obra, artista y fotos; y el respaldo de build_datos (archivar + reaplicar) no los pierde */
        const guardado = JSON.parse(fs.readFileSync(path.join(x.dir, 'cambios.json'), 'utf8'));
        assert.strictEqual(crearCatalogo({ carpeta: x.dir, datosBase: x.datosBase, catalogoBase: 'no-hay', store: x.store }).catalogo.obras['uno-2'].artista, 'nueva-artista');
        assert.deepStrictEqual(C.aplicar(x.datos(), guardado), x.datos());
        /* por la ruta HTTP: binario, con las mismas protecciones */
        const rutasP = rutasCatalogo({ panel: x.p, base: 'http://localhost:1' });
        const sube = async (headers, cuerpo) => {
          const req = Object.assign(require('stream').Readable.from([cuerpo]), { method: 'POST', headers }); let st, txt;
          await rutasP(req, { writeHead: (s) => { st = s; }, end: (t) => { txt = t; } }, new URL('http://localhost:1/api/catalogo/foto'));
          return { st, ...(txt ? JSON.parse(txt) : {}) };
        };
        assert.strictEqual((await sube({ 'content-type': 'application/octet-stream' }, bytes('gps.jpg'))).st, 403);
        assert((await sube({ 'x-panel': '1', 'content-type': 'application/octet-stream' }, bytes('gps.jpg'))).u.startsWith('/fotos/v1/web/n-'));
        assert.strictEqual((await sube({ 'x-panel': '1', 'content-type': 'application/octet-stream' }, Buffer.from('hola'))).error, 'foto_tipo');
        console.log('ok   ', nombreStore, '- panel: obra y artista nuevos, fotos y publicación');
      } catch (e) { fallos++; console.log('FALLA', nombreStore, '- panel: obra nueva\n', e.stack); }
    }
  }
  console.log(`\n${total - fallos}/${total} casos`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });

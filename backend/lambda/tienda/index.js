'use strict';

/* Lambdas de la tienda.
 *   GET  /tienda/estado          opciones de entrega y disponibilidad en vivo
 *   POST /tienda/cotizar         precios y disponibilidad del carrito, calculados aquí
 *   POST /tienda/checkout        aparta las piezas y crea la sesión de Stripe Checkout
 *   POST /tienda/cancelar        libera un pago sin terminar (pide la clave que solo tiene ese navegador)
 *   GET  /tienda/sesion          confirma contra Stripe al regresar del pago
 *   POST /tienda/seguimiento      avance del pedido con el enlace privado
 *   webhook (URL de función)      avisos firmados de Stripe
 *   conciliar (tarea programada)  respaldo si un aviso no llega
 *   sembrar (a mano)              da de alta en la tabla las piezas nuevas del catálogo */

const L = require('./lib');
const { conModo } = require('./store');
const { crearCatalogoVivo, leerS3 } = require('./catalogo_vivo');
const { crearDominio } = require('./dominio');
const { crearCuentas } = require('./cuentas');
const { crearDirecciones, proveedorAWS } = require('./direcciones');

/* Respuesta, lectura del cuerpo y errores: iguales para todas las rutas. */
function herramientas(origen) {
  const ipDe = (ev) => ev.requestContext && ev.requestContext.identity && ev.requestContext.identity.sourceIp;
  const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Headers': 'Content-Type,X-Api-Key', 'Cache-Control': 'no-store' };
  const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
  const cuerpo = (ev) => {
    const crudo = ev.isBase64Encoded ? Buffer.from(ev.body || '', 'base64').toString('utf8') : ev.body || '';
    try { const j = JSON.parse(crudo); if (j && typeof j === 'object') return j; } catch (e) { /* abajo */ }
    throw new L.ErrorTienda('json');
  };
  const atender = (fn) => async (ev = {}) => {
    try { return reply(200, { ok: true, ...(await fn(ev)) }); }
    catch (e) {
      if (e instanceof L.ErrorTienda) return reply(e.status, { ok: false, error: e.codigo, ...e.extra });
      console.error('tienda', e && e.message); return reply(500, { ok: false, error: 'interno' });
    }
  };
  return { ipDe, cuerpo, atender, reply };
}
const rutasDirecciones = (dirs, { ipDe, cuerpo, atender }) => ({
  direcciones: atender(async (ev) => dirs.buscar(cuerpo(ev).q, ipDe(ev))),   // por POST: lo escrito no queda en registros de acceso
  direccionElegir: atender(async (ev) => { const b = cuerpo(ev); return dirs.elegir(b.id, b.q, ipDe(ev)); }),
});

function crearHandlers({ origen = 'https://cucoarts.com', webhookSecret, modo, ...deps }) {
  const m = L.exigirModo(modo);
  if ((m === 'real') !== (deps.stripe.modo === 'real')) throw new Error('El cobrador y la tienda no están en el mismo modo.');
  deps.store = conModo(deps.store, m);
  const d = crearDominio({ ...deps, sal: webhookSecret });
  const cuentas = crearCuentas({ ...deps, sal: webhookSecret });
  const dirs = crearDirecciones({ store: deps.store, proveedor: deps.proveedorDirecciones, ahora: deps.ahora });
  const { ipDe, cuerpo, atender, reply } = herramientas(origen);

  return {
    dominio: d,
    estado: atender(async () => ({
      modo: deps.stripe.modo, direcciones: dirs.activo, transferencia: !!deps.datosTransferencia, paises: L.PAISES, maxLineas: L.MAX_LINEAS, reservaMin: L.RESERVA_MIN,
      economicas: Object.values(deps.catalogo.obras).filter((o) => o.economico).map((o) => o.h), envios: Object.entries(L.ENVIOS).map(([id, e]) => ({ id, nombre: e.nombre, monto: e.monto, nota: e.nota, nombreEn: e.nombreEn, notaEn: e.notaEn })),
      disponibilidad: await d.disponibilidad(),
    })),
    ...rutasDirecciones(dirs, { ipDe, cuerpo, atender }),
    cotizar: atender(async (ev) => {
      const b = cuerpo(ev);
      let c = L.cotizar(deps.catalogo, b.items, null);
      const opciones = L.opciones(deps.catalogo, c.lineas, b.destino);      // sin destino todavía: solo la obra
      if (opciones.length) c = L.cotizar(deps.catalogo, b.items, opciones.includes(b.envio) ? b.envio : opciones[0]);
      const propias = b.anterior ? await d.reservaDe(b.anterior.pedido, b.anterior.token) : {};
      const disp = await d.disponibilidad(propias);
      const de = (l) => {
        const d = disp[l.h], o = deps.catalogo.obras[l.h];
        if (l.sobrePedido) return { libres: 20, estado: 'disponible' };
        if (!l.talla) return { libres: d ? d.libres : o.unidades, estado: d ? d.estado : 'disponible' };
        const libres = d ? d.tallas[l.talla] : o.tallas[l.talla];
        return { libres, estado: libres > 0 ? 'disponible' : d && d.apartadas.includes(l.talla) ? 'reservada' : 'vendida' };
      };
      const notas = c.lineas.some((l) => l.sobrePedido)
        ? { notas: Object.fromEntries(opciones.map((id) => [id, { nota: L.notaEnvio(id, c.lineas, 'es'), notaEn: L.notaEnvio(id, c.lineas, 'en') }])) } : {};
      return { ...c, ...notas, opciones, pendiente: Object.keys(propias).length > 0, lineas: c.lineas.map((l) => ({ ...l, ...de(l) })) };
    }),
    checkout: atender(async (ev) => {
      const b = cuerpo(ev);
      const ip = ev.requestContext && ev.requestContext.identity && ev.requestContext.identity.sourceIp;
      return d.crearCheckout({ items: b.items, envio: b.envio, ref: b.ref, anterior: b.anterior, contacto: b.contacto, direccion: b.direccion, pago: b.pago, lang: b.lang, ip });
    }),
    /* cuenta: todo por POST para que ni el enlace ni la sesión queden en registros de acceso */
    cuentaEnlace: atender(async (ev) => cuentas.pedirEnlace(cuerpo(ev).correo, ipDe(ev), cuerpo(ev).lang)),
    cuentaEntrar: atender(async (ev) => cuentas.entrar(cuerpo(ev).token, cuerpo(ev).confirmar)),
    cuenta: atender(async (ev) => cuentas.ver(cuerpo(ev).sesion)),
    cuentaGuardar: atender(async (ev) => { const b = cuerpo(ev); return cuentas.guardar(b.sesion, b); }),
    cuentaSalir: atender(async (ev) => cuentas.salir(cuerpo(ev).sesion)),
    cuentaBorrar: atender(async (ev) => { const b = cuerpo(ev); return cuentas.borrar(b.sesion, b.confirmar); }),
    cancelar: atender(async (ev) => { const b = cuerpo(ev); return d.cancelar(b.pedido, b.token); }),
    sesion: atender(async (ev) => d.verSesion(ev.queryStringParameters && ev.queryStringParameters.session_id)),

    seguimiento: atender(async (ev) => d.verSeguimiento(cuerpo(ev).t)),   // por POST: el enlace no queda en registros de acceso

    /* La firma se verifica sobre el cuerpo tal como llegó, antes de interpretarlo. */
    webhook: async (ev = {}) => {
      const crudo = ev.isBase64Encoded ? Buffer.from(ev.body || '', 'base64').toString('utf8') : ev.body || '';
      const h = ev.headers || {};
      const firma = h['stripe-signature'] || h['Stripe-Signature'];
      if (!L.firmaValida(crudo, firma, webhookSecret, Math.floor((deps.ahora ? deps.ahora() : new Date()).getTime() / 1000))) return reply(400, { ok: false, error: 'firma' });
      let evento;
      try { evento = JSON.parse(crudo); } catch (e) { return reply(400, { ok: false, error: 'json' }); }
      if (!evento || !evento.id || !evento.data || !evento.data.object) return reply(400, { ok: false, error: 'evento' });
      if (!!evento.livemode !== (m === 'real')) return reply(400, { ok: false, error: 'modo' });     // aviso de prueba en real, o al revés
      try { return reply(200, { ok: true, ...(await d.procesarEvento(evento)) }); }
      catch (e) { console.error('webhook', evento.type, e && e.message); return reply(500, { ok: false, error: 'reintentar' }); }
    },
    conciliar: async () => ({ ...(await d.conciliar({ minEdadSeg: 300 })), anonimizados: await d.anonimizarDiario() }),
    sembrar: async () => { await d.sembrar(); return { ok: true }; },   // se invoca a mano; nunca pisa piezas que ya existen
  };
}

const correoSES = (ses, SendEmailCommand, de, responderA) => ({ enviar: ({ para, asunto, texto, html }) => ses.send(new SendEmailCommand({
  FromEmailAddress: de.includes('<') ? de : `CUCO ARTS <${de}>`, Destination: { ToAddresses: [para] }, ReplyToAddresses: [responderA],
  Content: { Simple: { Subject: { Data: asunto, Charset: 'UTF-8' }, Body: { Text: { Data: texto, Charset: 'UTF-8' }, ...(html ? { Html: { Data: html, Charset: 'UTF-8' } } : {}) } } },
})) });

/* ---------- dependencias reales en AWS (todavía no desplegado) ---------- */
let listo = null, soloDir = null;
/* Las sugerencias de dirección solo usan la tabla (topes) y Amazon Location: sin secretos, cobrador, correo ni
 * catálogo, para que el primer uso (arranque en frío) no haga esperar al comprador mientras escribe. */
function enLambdaDirecciones() {
  const region = process.env.AWS_REGION || 'us-east-2';
  const { DynamoStore } = require('./store');
  const store = conModo(new DynamoStore(process.env.TIENDA_TABLE), L.exigirModo(process.env.TIENDA_MODO));
  const dirs = crearDirecciones({ store, proveedor: proveedorAWS(region) });
  return rutasDirecciones(dirs, herramientas(process.env.ORIGEN || 'https://cucoarts.com'));
}
async function enLambda() {
  const region = process.env.AWS_REGION || 'us-east-2';
  const { SSMClient, GetParameterCommand } = require('@aws-sdk/client-ssm');
  const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2');
  const ssm = new SSMClient({ region }), ses = new SESv2Client({ region });
  const secreto = async (nombre) => (await ssm.send(new GetParameterCommand({ Name: nombre, WithDecryption: true }))).Parameter.Value;
  const { DynamoStore } = require('./store');
  const { crearStripe } = require('./stripe');
  /* El modo se fija al publicar (TIENDA_MODO en serverless.yml). Las llaves reales viven en parámetros aparte, bajo
   * …/tienda/real/, para que nunca se use por error una llave de prueba como real ni al revés. */
  const modo = L.exigirModo(process.env.TIENDA_MODO);
  const deModo = (nombre) => (modo === 'real' ? nombre.replace('/tienda/', '/tienda/real/') : nombre);
  if (modo === 'real' && (process.env.STRIPE_SECRET_KEY || process.env.STRIPE_WEBHOOK_SECRET)) throw new Error('En modo real las llaves solo salen de SSM.');
  /* opcional: sin el parámetro, la tienda no ofrece transferencia. Los datos del banco nunca van en el repo. */
  const datosTransferencia = process.env.TRANSFERENCIA_PARAM ? await secreto(process.env.TRANSFERENCIA_PARAM).catch((e) => { if (e.name === 'ParameterNotFound') return null; throw e; }) : null;
  /* catálogo que publica el panel; sin CATALOGO_BUCKET (o sin publicación todavía) se usa el empaquetado */
  const vivo = crearCatalogoVivo({ base: require('./catalogo.json'), leer: process.env.CATALOGO_BUCKET ? leerS3(process.env.CATALOGO_BUCKET, region) : null });
  const handlers = crearHandlers({
    modo, datosTransferencia,
    store: new DynamoStore(process.env.TIENDA_TABLE),
    stripe: crearStripe(process.env.STRIPE_SECRET_KEY || await secreto(deModo(process.env.STRIPE_KEY_PARAM)), undefined, modo),
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || await secreto(deModo(process.env.STRIPE_WEBHOOK_PARAM)),
    catalogo: vivo.catalogo,
    urlBase: process.env.URL_BASE,
    origen: process.env.ORIGEN,
    avisarA: process.env.NOTIFY_TO,
    retencionDias: Number(process.env.RETENCION_DIAS) || undefined,
    maxEnlacesDia: Number(process.env.MAX_ENLACES_DIA) || undefined,
    proveedorDirecciones: proveedorAWS(region),
    correo: correoSES(ses, SendEmailCommand, process.env.NOTIFY_FROM, process.env.NOTIFY_TO),
  });
  return { handlers, vivo };
}
/* Lo que cobra o aparta exige un catálogo confiable; lo demás (avisos de Stripe, seguimiento) no se detiene por él. */
const CON_CATALOGO = ['estado', 'cotizar', 'checkout', 'sembrar'];
const DE_DIRECCIONES = ['direcciones', 'direccionElegir'];
const lambda = (nombre) => async (ev) => {
  if (DE_DIRECCIONES.includes(nombre)) return (soloDir || (soloDir = enLambdaDirecciones()))[nombre](ev);
  if (!listo) listo = enLambda().catch((e) => { listo = null; throw e; });
  const { handlers, vivo } = await listo;
  try { await vivo.refrescar(); }
  catch (e) {
    console.error('catalogo', e.name);
    if (CON_CATALOGO.includes(nombre)) return { statusCode: 503, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': process.env.ORIGEN || 'https://cucoarts.com', 'Cache-Control': 'no-store' }, body: JSON.stringify({ ok: false, error: 'interno' }) };
  }
  return handlers[nombre](ev);
};

module.exports = {
  crearHandlers, correoSES,
  estado: lambda('estado'), cotizar: lambda('cotizar'), checkout: lambda('checkout'), cancelar: lambda('cancelar'),
  sesion: lambda('sesion'), webhook: lambda('webhook'), conciliar: lambda('conciliar'), sembrar: lambda('sembrar'), seguimiento: lambda('seguimiento'),
  direcciones: lambda('direcciones'), direccionElegir: lambda('direccionElegir'), cuentaEnlace: lambda('cuentaEnlace'), cuentaEntrar: lambda('cuentaEntrar'), cuenta: lambda('cuenta'), cuentaGuardar: lambda('cuentaGuardar'), cuentaSalir: lambda('cuentaSalir'), cuentaBorrar: lambda('cuentaBorrar'),
};

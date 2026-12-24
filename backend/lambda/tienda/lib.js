'use strict';

/* Reglas puras de la tienda: precios, envío, reparto, firma de Stripe. Sin red ni AWS. */

const crypto = require('crypto');

const RESERVA_MIN = 35;            // Stripe exige entre 30 min y 24 h; el margen evita rechazos por diferencia de reloj
const MAX_LINEAS = 10;
const TOLERANCIA_FIRMA = 300;      // segundos

const UE = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'];

/* Las tarifas viven en tarifas.json. Solo el envío internacional se confirma por correo (aquí se cobra la base). Los textos se arman con esos mismos números. */
const T = require('./tarifas.json');
const p$ = (n) => '$' + n.toLocaleString('en-US');
const ENVIOS = {
  domicilio: {
    nombre: 'A domicilio en el área de Monterrey', monto: T.domicilio.monto, paises: ['MX'], dias: { unidad: 'business_day', min: 2, max: 10 },
    nota: 'De 2 a 10 días hábiles.',
  },
  domicilio_350: {
    nombre: 'A domicilio en Juárez, García o Santiago', monto: T.domicilio_350.monto, paises: ['MX'], dias: { unidad: 'business_day', min: 2, max: 10 },
    nota: 'De 2 a 10 días hábiles.',
  },
  economico: {
    nombre: 'Envío nacional económico', monto: T.economico.monto, paises: ['MX'], dias: { unidad: 'business_day', min: 2, max: 10 },
    nota: `${p$(T.economico.monto)} a cualquier parte de México, para obra en papel sin marco. De 2 a 10 días hábiles.`,
  },
  nacional: {
    nombre: 'Envío nacional por DHL', monto: T.nacional.monto, paises: ['MX'], dias: { unidad: 'business_day', min: 2, max: 10 },
    nota: `${p$(T.nacional.monto)} a cualquier parte de México por DHL. De 2 a 10 días hábiles.`,
  },
  recoger: { nombre: 'Recoger con el artista', monto: T.recoger.monto, entregaLocal: true, nota: 'Gratis. El punto de recolección se confirma por correo.' },
  punto: { nombre: 'Punto de entrega acordado', monto: T.punto.monto, entregaLocal: true, nota: 'El punto y la hora se acuerdan por correo.' },
  /* pedido solo de playeras: una tarifa por pedido; con obra en el carrito manda la de la obra */
  playera_local: {
    nombre: 'Playeras a domicilio en el área de Monterrey', monto: T.playera_local.monto, paises: ['MX'], dias: { unidad: 'business_day', min: 2, max: 10 },
    nota: 'De 2 a 10 días hábiles.',
  },
  playera_nacional: {
    nombre: 'Envío nacional de playeras', monto: T.playera_nacional.monto, paises: ['MX'], dias: { unidad: 'business_day', min: 2, max: 10 },
    nota: `${p$(T.playera_nacional.monto)} a cualquier parte de México. De 2 a 10 días hábiles.`,
  },
  internacional: {
    nombre: 'Envío a Estados Unidos, Unión Europea o Japón', monto: T.internacional.monto, porConfirmar: true, paises: ['US', 'JP', ...UE], dias: { unidad: 'day', min: 5, max: 30 },
    nota: `Tarifa base de ${p$(T.internacional.monto)}; el total se confirma por correo. De 5 a 30 días naturales. Impuestos de importación a cargo de quien compra.`,
  },
};

/* Las mismas entregas en inglés (el comprador compró en /en/tienda). Los montos salen de tarifas.json. */
const EN = {
  domicilio: ['Home delivery, Monterrey area', '2 to 10 business days.'],
  domicilio_350: ['Home delivery to Juárez, García or Santiago', '2 to 10 business days.'],
  economico: ['Economy shipping within Mexico', `${p$(T.economico.monto)} MXN anywhere in Mexico, for unframed works on paper. 2 to 10 business days.`],
  nacional: ['DHL shipping within Mexico', `${p$(T.nacional.monto)} MXN anywhere in Mexico by DHL. 2 to 10 business days.`],
  recoger: ['Pick up from the artist', 'Free. The pickup place is confirmed by email.'],
  punto: ['Agreed meeting point', 'Place and time are agreed by email.'],
  playera_local: ['T-shirt home delivery, Monterrey area', '2 to 10 business days.'],
  playera_nacional: ['T-shirt shipping within Mexico', `${p$(T.playera_nacional.monto)} MXN anywhere in Mexico. 2 to 10 business days.`],
  internacional: ['Shipping to the United States, European Union or Japan', `Base rate of ${p$(T.internacional.monto)} MXN; the total is confirmed by email. 5 to 30 calendar days. Import duties are paid by the buyer.`],
};
for (const [id, [nombreEn, notaEn]] of Object.entries(EN)) Object.assign(ENVIOS[id], { nombreEn, notaEn });

/* Idioma del pedido: lo manda el navegador y solo puede ser uno de estos dos. */
const idioma = (v) => (v === 'en' ? 'en' : 'es');
const envioTexto = (metodo, lang) => { const e = ENVIOS[metodo]; return lang === 'en' ? { nombre: e.nombreEn, nota: e.notaEn } : { nombre: e.nombre, nota: e.nota }; };
/* la tienda en inglés vive en /en/tienda/ (mismo dominio) */
const urlDe = (urlBase, lang) => (lang === 'en' ? urlBase.replace('/tienda/', '/en/tienda/') : urlBase);

/* Pasos que ve el comprador. Los de entrega se marcan a mano en el panel: no hay rastreo automático de paquetería. */
const PASOS = {
  pagado: 'Pago recibido', preparando: 'Preparando tu obra', empacada: 'Obra empacada', enviado: 'Envío realizado',
  en_camino: 'En camino', listo_recoger: 'Lista para recoger', entregado: 'Entregada',
};
const flujo = (metodo) => (ENVIOS[metodo] && ENVIOS[metodo].entregaLocal
  ? ['pagado', 'preparando', 'empacada', 'listo_recoger', 'entregado']
  : ['pagado', 'preparando', 'empacada', 'enviado', 'en_camino', 'entregado']);
const tituloPaso = (estado, metodo) => (estado === 'listo_recoger' && metodo === 'punto' ? 'Lista para entregar en el punto acordado' : PASOS[estado]);

/* Reparto como lista de beneficiarios (no un 70/30 fijo): una exposición puede traer el suyo. Se copia en cada línea del pedido. */
const repartoNormal = (artista) => [{ beneficiario: 'cuco', porcentaje: 30 }, { beneficiario: 'artista:' + artista, porcentaje: 70 }];

/* Estados del pedido y cambios permitidos (los de entrega los usará el panel de la fase 4). */
const TRANSICIONES = {
  pendiente_pago: ['pagado', 'expirado', 'cancelado', 'revisar'],
  pendiente_transferencia: ['pagado', 'expirado', 'cancelado'],
  expirado: ['pagado', 'revisar'],
  cancelado: ['pagado', 'revisar', 'reembolsado'],
  pagado: ['preparando', 'cancelado', 'reembolsado'],
  preparando: ['empacada', 'cancelado', 'reembolsado'],
  empacada: ['enviado', 'listo_recoger', 'cancelado', 'reembolsado'],
  enviado: ['en_camino', 'reembolsado'],
  en_camino: ['entregado', 'reembolsado'],
  listo_recoger: ['entregado', 'cancelado', 'reembolsado'],
  entregado: ['reembolsado'],
  revisar: ['pagado', 'cancelado', 'reembolsado'],
  reembolsado: [],
};
const puedeCambiar = (de, a) => (TRANSICIONES[de] || []).includes(a);

class ErrorTienda extends Error {
  constructor(codigo, status = 400, extra = {}) { super(codigo); this.codigo = codigo; this.status = status; this.extra = extra; }
}

/* ---------- quién compra y a dónde va: el domicilio decide qué entregas existen ---------- */
const PAISES = ['MX', 'US', 'JP', ...UE];
const LOCALES = ['recoger', 'punto'];                       // no necesitan domicilio
const limpio = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
/* Rangos de código postal por municipio, cotejados con el catálogo de Correos de México (actualizado 22-dic-2026).
 * $200: Monterrey, Escobedo, Santa Catarina, San Pedro, San Nicolás, Apodaca y Guadalupe. $350: García, Juárez y Santiago. */
const ZONAS = {
  domicilio: [[64000, 64999], [66050, 66099], [66100, 66199], [66350, 66399], [66200, 66299], [66400, 66499], [66600, 66649], [67100, 67209]],
  domicilio_350: [[66000, 66049], [67250, 67299], [67300, 67349]],
};
const zona = (cp) => (/^\d{5}$/.test(cp) ? Object.keys(ZONAS).find((z) => ZONAS[z].some(([a, b]) => Number(cp) >= a && Number(cp) <= b)) || null : null);
const esCorreo = (c) => /^[^\s@<>]{1,64}@[^\s@<>]+\.[^\s@<>]{2,}$/.test(c) && c.length <= 120;

function validarContacto(c = {}) {
  const out = { correo: limpio(c.correo, 120).toLowerCase(), nombre: limpio(c.nombre, 80), telefono: limpio(c.telefono, 25) };
  if (!esCorreo(out.correo)) throw new ErrorTienda('correo');
  if (out.nombre.length < 2) throw new ErrorTienda('nombre');
  if (out.telefono.replace(/\D/g, '').length < 10) throw new ErrorTienda('telefono');
  return out;
}
function validarDireccion(d) {
  if (!d || typeof d !== 'object') throw new ErrorTienda('direccion');
  const out = { line1: limpio(d.line1, 120), colonia: limpio(d.colonia, 80), interior: limpio(d.interior, 20), line2: limpio(d.line2, 120), city: limpio(d.city, 60), state: limpio(d.state, 60), postal_code: limpio(d.postal_code, 12), country: limpio(d.country, 2).toUpperCase() };
  if (!PAISES.includes(out.country)) throw new ErrorTienda('pais');
  if (out.country === 'MX' ? !/^\d{5}$/.test(out.postal_code) : out.postal_code.length < 3) throw new ErrorTienda('codigo_postal');
  if (out.country === 'MX' && out.colonia.length < 2) throw new ErrorTienda('colonia');
  if (out.line1.length < 3 || out.city.length < 2) throw new ErrorTienda('direccion');
  return out;
}
/* destino: { recoger: true } o { country, postal_code }. La primera opción es la que se propone. */
function opciones(catalogo, lineas, destino) {
  if (!destino) return [];
  if (destino.recoger) return LOCALES.slice();
  if (destino.country !== 'MX') return PAISES.includes(destino.country) ? ['internacional'] : [];
  const z = zona(String(destino.postal_code)), obra = lineas.filter((l) => !catalogo.obras[l.h].tallas);   // las playeras viajan con la obra
  if (z) return [obra.length ? z : 'playera_local'];
  if (!/^\d{5}$/.test(String(destino.postal_code))) return [];
  if (!obra.length) return ['playera_nacional'];
  return [obra.every((l) => catalogo.obras[l.h].economico && !l.enmarcar) ? 'economico' : 'nacional'];
}

/* Playeras: la obra trae tallas { S: n, ... } y cada talla es una pieza aparte (p-<obra>.<talla>). Lo demás, una pieza. */
const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
/* sobre pedido: se fabrica al venderse, así que no tiene piezas ni tope; tallas solo dice cuáles se ofrecen */
const DIAS_PEDIDO = 10;                                   // días hábiles de entrega
const conStock = (items) => items.filter((l) => !l.sobrePedido);
const piezasDe = (o) => (o.sobrePedido ? [] : o.tallas
  ? Object.keys(o.tallas).map((t) => ({ pieza: o.pieza + '.' + t, talla: t, unidades: o.tallas[t] }))
  : [{ pieza: o.pieza, talla: null, unidades: o.unidades }]);
const PEDIDO_TXT = { es: `sobre pedido, ${DIAS_PEDIDO} días hábiles`, en: `made to order, ${DIAS_PEDIDO} business days` };
const conTalla = (l, lang) => {
  const x = [l.talla && `${lang === 'en' ? 'size' : 'talla'} ${l.talla}`, l.sobrePedido && PEDIDO_TXT[lang === 'en' ? 'en' : 'es']].filter(Boolean).join(' · ');
  return x ? `${l.titulo} (${x})` : l.titulo;
};
/* la nota de la entrega: con algo sobre pedido en el carrito no se puede prometer 2 a 10 días */
function notaEnvio(metodo, items, lang) {
  const e = ENVIOS[metodo], en = lang === 'en';
  if (!items.some((l) => l.sobrePedido)) return en ? e.notaEn : e.nota;
  if (metodo === 'internacional') return en ? `Your order includes a made-to-order T-shirt (${DIAS_PEDIDO} business days). International shipping time and total are confirmed by email.`
    : `Tu pedido incluye playera sobre pedido (${DIAS_PEDIDO} días hábiles). El plazo y el total del envío internacional se confirman por correo.`;
  if (e.entregaLocal) return en ? `Your order includes a made-to-order T-shirt: ready in ${DIAS_PEDIDO} business days. The place is confirmed by email.`
    : `Tu pedido incluye playera sobre pedido: lista en ${DIAS_PEDIDO} días hábiles. El lugar se confirma por correo.`;
  return en ? `Your order includes a made-to-order T-shirt: delivery in ${DIAS_PEDIDO} business days.` : `Tu pedido incluye playera sobre pedido: entrega en ${DIAS_PEDIDO} días hábiles.`;
}

/* Del navegador solo se aceptan identificadores y cantidades. Precio, título y disponibilidad salen del catálogo del servidor:
 * cualquier otro campo que venga en la petición se ignora. */
function cotizar(catalogo, items, envio) {
  if (!Array.isArray(items) || !items.length) throw new ErrorTienda('carrito_vacio');
  if (items.length > MAX_LINEAS) throw new ErrorTienda('demasiadas_lineas');
  const juntos = new Map(), marcos = new Set();
  for (const it of items) {
    const h = it && typeof it.h === 'string' ? it.h : '';
    const q = it && it.q === undefined ? 1 : it && it.q;
    if (!Object.prototype.hasOwnProperty.call(catalogo.obras, h) || catalogo.obras[h].oculta) throw new ErrorTienda('obra_desconocida');
    if (catalogo.obras[h].ubic) throw new ErrorTienda('cotizar_envio', 409, { items: [h] });     // fuera de México: sin cobro en línea
    if (!Number.isInteger(q) || q < 1 || q > 20) throw new ErrorTienda('cantidad');
    const tallas = catalogo.obras[h].tallas, talla = tallas ? String((it && it.talla) || '') : '';
    if (tallas && !Object.prototype.hasOwnProperty.call(tallas, talla)) throw new ErrorTienda('talla', 409, { items: [h] });
    const llave = h + '|' + talla, previa = juntos.get(llave);
    juntos.set(llave, { h, talla, q: (previa ? previa.q : 0) + q });
    if (it.marco === true && !catalogo.obras[h].sinMarco) marcos.add(h);       // solo se anota: el enmarcado se cotiza después y no se cobra aquí
  }
  if (envio !== null && !Object.prototype.hasOwnProperty.call(ENVIOS, envio)) throw new ErrorTienda('envio');
  const obra = [...juntos.values()].filter(({ h }) => !catalogo.obras[h].tallas);
  if (obra.length ? /^playera_/.test(envio || '') : ['domicilio', 'domicilio_350', 'economico', 'nacional'].includes(envio)) throw new ErrorTienda('envio');
  if (envio === 'economico' && !obra.every(({ h }) => catalogo.obras[h].economico && !marcos.has(h))) throw new ErrorTienda('envio');
  const lineas = [...juntos.values()].map(({ h, talla, q }) => {
    const o = catalogo.obras[h];
    if (!o.sobrePedido && q > Math.max(1, talla ? o.tallas[talla] : o.unidades)) throw new ErrorTienda('cantidad', 409, { items: [h] });
    return { h, q, pieza: talla ? o.pieza + '.' + talla : o.pieza, ...(talla ? { talla } : {}), ...(o.sobrePedido ? { sobrePedido: true } : {}), titulo: o.titulo, artista: o.artista, artistaNombre: o.autor, img: o.img, precio: o.precio, ...(marcos.has(h) ? { enmarcar: true } : {}) };
  });
  const subtotal = lineas.reduce((s, l) => s + l.precio * l.q, 0);
  const e = envio === null ? { nombre: null, monto: 0 } : ENVIOS[envio];
  return { lineas, envio: { metodo: envio, nombre: e.nombre, monto: e.monto }, subtotal, total: subtotal + e.monto };
}

/* Parámetros de POST /v1/checkout/sessions. https://docs.stripe.com/api/checkout/sessions/create */
function parametrosSesion({ pedido, urlBase, expira }) {
  const e = ENVIOS[pedido.envio.metodo], lang = idioma(pedido.lang), en = lang === 'en', t = envioTexto(pedido.envio.metodo, lang), url = urlDe(urlBase, lang);
  const linea = (nombre, monto, cantidad, extra = {}) => ({ quantity: cantidad, price_data: { currency: 'mxn', unit_amount: monto * 100, product_data: { name: nombre, ...extra } } });
  const p = {
    mode: 'payment',
    allowed_payment_method_types: ['card'],
    locale: en ? 'en' : 'es-419',
    line_items: pedido.items.map((l) => linea(`${conTalla(l, lang)}, ${en ? 'by' : 'de'} ${l.artistaNombre}${l.enmarcar ? (en ? ' (framing to be quoted)' : ' (enmarcado por cotizar)') : ''}`.slice(0, 250), l.precio, l.q, l.img ? { images: [l.img] } : {})),
    client_reference_id: pedido.id,
    metadata: { pedido: pedido.id },
    payment_intent_data: { metadata: { pedido: pedido.id } },
    expires_at: expira,
    success_url: `${url}?session_id={CHECKOUT_SESSION_ID}#/gracias`,
    cancel_url: `${url}?cancelado=1#/carrito`,
    custom_text: { submit: { message: notaEnvio(pedido.envio.metodo, pedido.items, lang) + (pedido.items.some((l) => l.enmarcar) ? (en ? ' Framing is quoted separately: it is not charged today.' : ' El enmarcado se cotiza aparte: hoy no se cobra.') : '') } },
  };
  /* el domicilio y el teléfono ya se pidieron en la tienda: Stripe solo cobra */
  if (e.monto) p.line_items.push(linea(t.nombre, e.monto, 1));
  if (pedido.cliente && pedido.cliente.correo) p.customer_email = pedido.cliente.correo;
  return p;
}

/* application/x-www-form-urlencoded con corchetes, como lo espera la API de Stripe. */
function formEncode(obj) {
  const out = [];
  const anda = (v, k) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => anda(x, `${k}[${i}]`));
    else if (typeof v === 'object') Object.entries(v).forEach(([kk, x]) => anda(x, k ? `${k}[${kk}]` : kk));
    else out.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  };
  anda(obj, '');
  return out.join('&');
}

const hmacHex = (secreto, dato) => crypto.createHmac('sha256', secreto).update(dato).digest('hex');

/* Encabezado Stripe-Signature de una carga (lo usan el simulador y las pruebas). */
const firmar = (crudo, secreto, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${hmacHex(secreto, `${t}.${crudo}`)}`;

/* Verificación manual sobre el cuerpo crudo. https://docs.stripe.com/webhooks#verify-manually */
function firmaValida(crudo, encabezado, secreto, ahora = Math.floor(Date.now() / 1000)) {
  if (!secreto || typeof encabezado !== 'string') return false;
  let t = null; const firmas = [];
  for (const parte of encabezado.split(',')) {
    const i = parte.indexOf('=');
    const k = parte.slice(0, i).trim(), v = parte.slice(i + 1).trim();
    if (k === 't') t = v; else if (k === 'v1') firmas.push(v);
  }
  if (!/^\d+$/.test(t || '') || Math.abs(ahora - Number(t)) > TOLERANCIA_FIRMA) return false;
  const esperada = Buffer.from(hmacHex(secreto, `${t}.${crudo}`));
  return firmas.some((f) => { const b = Buffer.from(f); return b.length === esperada.length && crypto.timingSafeEqual(b, esperada); });
}

/* Dos modos, sin mezclas: la llave debe ser del mismo modo que la tienda. Todo lo que no sea «real» a propósito es prueba.
 * Los mensajes nunca incluyen la llave. */
const MODOS = ['prueba', 'real'];
function exigirModo(modo) {
  const m = modo || 'prueba';
  if (!MODOS.includes(m)) throw new Error('Modo de tienda desconocido: debe ser «prueba» o «real».');
  return m;
}
function exigirLlave(llave, modo) {
  const t = exigirModo(modo) === 'real' ? 'live' : 'test';
  if (!new RegExp(`^(sk|rk)_${t}_[A-Za-z0-9_]+$`).test(llave || '')) throw new Error(t === 'test'
    ? 'La llave de Stripe no es de prueba (debe empezar con sk_test_ o rk_test_).'
    : 'La llave de Stripe no es real (en modo real debe empezar con sk_live_ o rk_live_).');
  return llave;
}
const exigirLlavePrueba = (llave) => exigirLlave(llave, 'prueba');     // la prueba local nunca usa otra cosa

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

module.exports = { DIAS_PEDIDO, conStock, notaEnvio, TALLAS, piezasDe, conTalla, idioma, envioTexto, urlDe, PAISES, LOCALES, esCorreo, zona, limpio, validarContacto, validarDireccion, opciones, PASOS, flujo, tituloPaso, RESERVA_MIN, MAX_LINEAS, ENVIOS, TRANSICIONES, ErrorTienda, repartoNormal, puedeCambiar, cotizar, parametrosSesion, formEncode, firmar, firmaValida, MODOS, exigirModo, exigirLlave, exigirLlavePrueba, sha256 };

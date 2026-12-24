'use strict';

/* Pedidos e inventario. Modelo: la OBRA (ficha) vive en el catálogo; la PIEZA (inventario) en el almacén, con contadores
 * libres / reservadas / vendidas. disponible -> reservada -> vendida, siempre con escrituras condicionales.
 * Regla de oro: una reserva solo se libera cuando Stripe confirma que la sesión ya no puede cobrarse. */

const crypto = require('crypto');
const L = require('./lib');
const { plantilla } = require('./correo');

const PENDIENTE = 'pendiente_pago';
const EVT_DIAS = 40;                    // Stripe reintenta hasta 3 días; se guarda de más
const RETENCION_DIAS = 30;               // pedidos sin pago: pasado este plazo se borran los datos del comprador
const MAX_INTENTOS_HORA = 12;           // por IP: nadie debe poder apartar el catálogo entero
const TRANSFER = 'pendiente_transferencia';
const PLAZO_TRANSFER_H = 48;             // cuánto se aparta la obra esperando el comprobante
const MAX_TRANSFER_PERSONA = 2, MAX_TRANSFER_DIA = 20;   // apartar sin pagar no debe poder vaciar el catálogo
const pesos = (n) => '$' + n.toLocaleString('en-US') + ' MXN';
const ocultar = (correo) => { const [u, d = ''] = correo.split('@'); return u.slice(0, 2) + '***@' + d.slice(0, 1) + '***' + d.slice(d.lastIndexOf('.')); };

/* Enmarcado: se pide al comprar, se cotiza en el panel y no entra en el cobro de Stripe. */
function enmarcado(p) {
  if (!p.items.some((l) => l.enmarcar)) return null;
  return p.marco ? { estado: p.marco.cobrado ? 'cobrado' : 'cotizado', precio: p.marco.precio } : { estado: 'por_cotizar', precio: null };
}

/* Internacional: solo se cobró la base. Cuando el panel captura el costo final se sabe cuánto falta. */
function pendienteDeEnvio(p) {
  const e = L.ENVIOS[p.envio.metodo];
  if (!e || !e.porConfirmar) return { porConfirmar: false, final: null, falta: 0 };
  if (p.envioFinal === undefined || p.envioFinal === null) return { porConfirmar: true, final: null, falta: null };
  return { porConfirmar: false, final: p.envioFinal, falta: p.extraCobrado ? 0 : Math.max(0, p.envioFinal - p.envio.monto) };
}

function crearDominio({ store, stripe, correo, catalogo, urlBase, avisarA, sal = '', datosTransferencia = null, retencionDias = RETENCION_DIAS, ahora = () => new Date() }) {
  const seg = () => Math.floor(ahora().getTime() / 1000);
  const iso = () => ahora().toISOString();
  const leer = (id) => store.get('PEDIDO', id);

  /* ---------- enlace de seguimiento: 192 bits al azar; quien lo tiene ve el avance, sin datos completos ---------- */
  const nuevoSeguimiento = () => crypto.randomBytes(24).toString('base64url');
  const enlace = (t, lang) => L.urlDe(urlBase, lang) + '#/pedido/' + t;
  async function asegurarSeguimiento(p) {             // pedidos creados antes de que existiera el enlace
    if (p.seguimiento || p.canal === 'en_persona') return p.seguimiento;
    const t = nuevoSeguimiento();
    await store.transact([{ update: { pk: 'PEDIDO', sk: p.id }, set: { seguimiento: t }, si: [['seguimiento', 'no_existe']] }, { put: { pk: 'SEG', sk: t, pedido: p.id } }]);
    return (await leer(p.id)).seguimiento;
  }

  /* ---------- inventario ---------- */
  async function sembrar() {
    const hay = new Set((await store.query('PIEZA')).map((p) => p.sk));
    for (const o of Object.values(catalogo.obras)) {
      for (const z of L.piezasDe(o)) {
        if (hay.has(z.pieza)) continue;    // nunca pisa el estado de una pieza que ya existe
        await store.transact([{ put: { pk: 'PIEZA', sk: z.pieza, obra: o.h, ...(z.talla ? { talla: z.talla } : {}), libres: z.unidades, reservadas: 0, vendidas: 0, retirada: false, exposicion: null }, si: [['pk', 'no_existe']] }]);
      }
    }
    for (const p of await store.query('PEDIDO')) await asegurarSeguimiento(p);
  }
  const estadoPieza = (p) => (p.retirada ? 'retirada' : p.libres > 0 ? 'disponible' : p.reservadas > 0 ? 'reservada' : 'vendida');

  /* Solo lo que se aparta del catálogo publicado. propias = { pieza: cantidad } que ya tiene reservada quien pregunta. */
  async function disponibilidad(propias = {}) {
    const out = {}, piezas = new Map((await store.query('PIEZA')).map((p) => [p.sk, p]));
    for (const o of Object.values(catalogo.obras)) {
      const l = L.piezasDe(o).map((z) => {
        const p = piezas.get(z.pieza);
        return { ...z, p, libres: !p ? z.unidades : p.retirada ? 0 : p.libres + (propias[z.pieza] || 0) };
      });
      if (l.every((x) => x.libres === x.unidades)) continue;
      const libres = l.reduce((n, x) => n + x.libres, 0);
      const estado = libres > 0 ? 'disponible' : l.some((x) => x.p && !x.p.retirada && x.p.reservadas > 0) ? 'reservada' : l.every((x) => x.p && x.p.retirada) ? 'retirada' : 'vendida';
      out[o.h] = { libres, estado, ...(o.tallas ? { tallas: Object.fromEntries(l.map((x) => [x.talla, x.libres])),
        apartadas: l.filter((x) => !x.libres && x.p && x.p.reservadas > 0).map((x) => x.talla) } : {}) };
    }
    return out;
  }

  /* ---------- reserva ---------- */
  const opsReserva = (pedido) => [
    { put: pedido, si: [['pk', 'no_existe']] },
    { put: { pk: 'PEND', sk: pedido.id } },
    ...L.conStock(pedido.items).map((l) => ({ update: { pk: 'PIEZA', sk: l.pieza }, add: { libres: -l.q, reservadas: l.q }, si: [['retirada', '=', false], ['libres', '>=', l.q]] })),
    { put: { pk: 'SEG', sk: pedido.seguimiento, pedido: pedido.id } },
  ];

  async function liberar(pedido, estado) {
    const r = await store.transact([
      { update: { pk: 'PEDIDO', sk: pedido.id }, set: { estado, historial: [...pedido.historial, { estado, fecha: iso() }] }, si: [['estado', '=', pedido.estado]] },
      { del: { pk: 'PEND', sk: pedido.id } },
      ...L.conStock(pedido.items).map((l) => ({ update: { pk: 'PIEZA', sk: l.pieza }, add: { libres: l.q, reservadas: -l.q }, si: [['reservadas', '>=', l.q]] })),
    ]);
    return r.ok;                          // false: otro proceso ya lo resolvió
  }

  const lineasBanco = String(datosTransferencia || '').split(/\||\n/).map((s) => s.trim()).filter(Boolean);

  async function crearCheckout({ items, envio, ref, ip, anterior, contacto, direccion, pago, lang }) {
    const transferencia = pago === 'transferencia';
    if (transferencia && !lineasBanco.length) throw new L.ErrorTienda('sin_transferencia', 404);
    const cot = L.cotizar(catalogo, items, envio);
    const quien = L.validarContacto(contacto);
    const local = L.LOCALES.includes(envio), dir = local ? null : L.validarDireccion(direccion);
    if (!L.opciones(catalogo, cot.lineas, local ? { recoger: true } : dir).includes(envio)) throw new L.ErrorTienda('envio');
    if (ip) {
      const n = await store.sumar('LIM', crypto.createHmac('sha256', sal).update(ip + '|' + iso().slice(0, 13)).digest('hex'), seg() + 7200);
      if (n > MAX_INTENTOS_HORA) throw new L.ErrorTienda('limite', 429);
    }
    if (anterior) await cancelar(anterior.pedido, anterior.token).catch(() => {});

    const id = 'PED-' + new Date(ahora().getTime() - 6 * 3600000).toISOString().slice(2, 10).replace(/-/g, '')   /* fecha de Monterrey */ + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const token = crypto.randomBytes(24).toString('base64url');
    const expira = seg() + (transferencia ? PLAZO_TRANSFER_H * 3600 : L.RESERVA_MIN * 60);
    if (transferencia) {
      const de = L.sha256(quien.correo);
      if ((await store.query('PEDIDO')).filter((p) => p.estado === TRANSFER && p.cliente && L.sha256(p.cliente.correo) === de).length >= MAX_TRANSFER_PERSONA) throw new L.ErrorTienda('transferencias_abiertas', 409);
      if ((await store.sumar('LIM', 'transferencia|' + iso().slice(0, 10), seg() + 2 * 86400)) > MAX_TRANSFER_DIA) throw new L.ErrorTienda('limite', 429);
    }
    const limpio = /^[A-Za-z0-9_-]{1,40}$/.test(ref || '') ? ref : null;
    const pedido = {   // ojo: nada de "expira" aquí; ese atributo es el TTL de la tabla y borraría el pedido
      pk: 'PEDIDO', sk: id, id, estado: transferencia ? TRANSFER : PENDIENTE, pago: transferencia ? 'transferencia' : 'tarjeta', creado: iso(), reservaHasta: expira, tokenHash: L.sha256(token),
      lang: L.idioma(lang), canal: limpio && limpio.startsWith('qr') ? 'qr_sala' : 'web', ref: limpio, exposicion: null, seguimiento: nuevoSeguimiento(),
      items: cot.lineas.map((l) => ({ ...l, reparto: L.repartoNormal(l.artista) })),
      envio: cot.envio, subtotal: cot.subtotal, total: cot.total, sesion: null, intent: null, cliente: { ...quien, direccion: dir },
      correoCliente: false, correoInterno: false, historial: [{ estado: transferencia ? TRANSFER : PENDIENTE, fecha: iso() }],
    };

    let r = await store.transact(opsReserva(pedido));
    if (!r.ok) {                          // quizá lo que estorba es una reserva vencida cuyo aviso no llegó
      await conciliar({ minEdadSeg: Infinity });   // solo las ya vencidas
      r = await store.transact(opsReserva(pedido));
    }
    if (!r.ok) {
      const apartan = L.conStock(pedido.items);
      const ocupadas = r.fallaron.filter((i) => i >= 2 && i < 2 + apartan.length).map((i) => apartan[i - 2].h);
      throw new L.ErrorTienda('no_disponible', 409, { items: ocupadas });
    }

    if (transferencia) {
      await correosTransferencia(await leer(id));
      return { transferencia: true, pedido: id, seguimiento: pedido.seguimiento, total: pedido.total, expira };
    }

    let sesion;
    try { sesion = await stripe.crearSesion(L.parametrosSesion({ pedido, urlBase, expira }), id); }
    catch (e) {
      console.error('stripe crear sesion', e.message);
      await liberar(pedido, 'cancelado');  // la dirección de pago nunca salió de aquí: nadie puede pagarla
      throw new L.ErrorTienda('cobrador', 502);
    }
    await store.transact([
      { update: { pk: 'PEDIDO', sk: id }, set: { sesion: sesion.id } },
      { put: { pk: 'SES', sk: sesion.id, pedido: id } },
    ]);
    return { url: sesion.url, pedido: id, token, expira };
  }

  async function cancelar(id, token) {
    const p = id && (await leer(String(id)));
    if (!p || p.tokenHash !== L.sha256(token)) throw new L.ErrorTienda('pedido', 404);
    if (p.estado !== PENDIENTE) return { estado: p.estado };
    if (p.sesion) {
      try { await stripe.expirarSesion(p.sesion); }
      catch (e) {                          // ya estaba pagada o vencida: manda lo que diga Stripe
        const s = await stripe.leerSesion(p.sesion);
        if (s.status === 'complete') { await cumplir(s); return { estado: (await leer(p.id)).estado }; }
        if (s.status !== 'expired') throw e;
      }
    }
    await liberar(p, 'cancelado');
    return { estado: (await leer(p.id)).estado };
  }

  /* Referencias propias del titular, para que su carrito no le marque como ocupadas sus piezas. */
  async function reservaDe(id, token) {
    const p = id && (await leer(String(id)));
    if (!p || p.estado !== PENDIENTE || p.tokenHash !== L.sha256(token)) return {};
    return Object.fromEntries(L.conStock(p.items).map((l) => [l.pieza, l.q]));
  }

  /* ---------- pago ---------- */
  const datosCliente = (s) => {
    const c = s.customer_details || {};
    const envio = (s.collected_information && s.collected_information.shipping_details) || s.shipping_details || null;
    return { nombre: (envio && envio.name) || c.name || null, correo: c.email || null, telefono: c.phone || null, direccion: (envio && envio.address) || null };
  };

  const indiceCuenta = (c, id) => (c && c.correo ? [{ put: { pk: 'CTA#' + L.sha256(c.correo.toLowerCase()), sk: id } }] : []);

  /* Privacidad: un pedido vencido o cancelado que nunca se cobró pierde los datos del comprador. El pedido se conserva
   * (sin TTL: un atributo de caducidad borraría también ventas). Los cobrados o en revisión no se tocan. */
  async function anonimizar() {
    const limite = ahora().getTime() - retencionDias * 86400000;
    let n = 0;
    for (const p of await store.query('PEDIDO')) {
      if (!['expirado', 'cancelado'].includes(p.estado) || !p.cliente || p.historial.some((e) => e.estado === 'pagado' || e.estado === 'revisar')) continue;
      if (Date.parse(p.historial[p.historial.length - 1].fecha) > limite) continue;
      const r = await store.transact([
        { update: { pk: 'PEDIDO', sk: p.id }, set: { cliente: null, anonimizado: iso() }, si: [['estado', '=', p.estado]] },
        ...(p.cliente.correo ? [{ del: { pk: 'CTA#' + L.sha256(p.cliente.correo), sk: p.id } }] : []),   // índices escritos antes de este cambio
      ]);
      if (r.ok) n++;
    }
    return n;
  }

  /* Una sola pasada al día: recorrer todos los pedidos en cada conciliación costaría de más. */
  async function anonimizarDiario() {
    return (await store.sumar('PURGA', iso().slice(0, 10), seg() + 3 * 86400)) === 1 ? anonimizar() : 0;
  }

  async function pedidoDeSesion(s) {
    const id = s.client_reference_id || (s.metadata && s.metadata.pedido);
    const p = id ? await leer(id) : null;
    return p && (!p.sesion || p.sesion === s.id) ? p : null;   // sesiones ajenas a la tienda se ignoran
  }

  async function aRevisar(p, s, motivo) {
    const r = await store.transact([
      { update: { pk: 'PEDIDO', sk: p.id }, set: { estado: 'revisar', motivo, sesion: s.id, intent: s.payment_intent || null, cliente: p.cliente || datosCliente(s), historial: [...p.historial, { estado: 'revisar', fecha: iso() }] }, si: [['estado', '=', p.estado]] },
      { del: { pk: 'PEND', sk: p.id } },
      ...(s.payment_intent ? [{ put: { pk: 'PI', sk: s.payment_intent, pedido: p.id } }] : []),
    ]);
    if (r.ok) await correo.enviar({ para: avisarA, asunto: `REVISAR pedido ${p.id}`, texto: `${motivo}\nSesión de Stripe: ${s.id}\nRevisar en el panel de Stripe y reembolsar si corresponde.` });
  }

  /* Idempotente: la puede llamar el aviso, el regreso del comprador y la conciliación, incluso a la vez. */
  async function cumplir(s) {
    const p = await pedidoDeSesion(s);
    if (!p || s.payment_status !== 'paid') return;
    /* un pedido que ya se cobró (aunque luego se cancele o reembolse) no se vuelve a cumplir */
    if (p.historial.some((e) => e.estado === 'pagado') || !L.puedeCambiar(p.estado, 'pagado') || p.estado === 'revisar') return enviarCorreos(p.id);
    if (!!s.livemode !== (stripe.modo === 'real')) return aRevisar(p, s, s.livemode ? 'Llegó un pago en modo real a una tienda en modo de prueba.' : 'Llegó un pago de prueba a la tienda en modo real.');
    if (s.currency !== 'mxn' || s.amount_total !== p.total * 100) return aRevisar(p, s, `El importe cobrado (${s.amount_total} ${s.currency}) no coincide con el pedido (${p.total * 100} mxn).`);

    const tarde = p.estado !== PENDIENTE;   // ya se había liberado: se vende solo si la pieza sigue libre
    const r = await store.transact([
      { update: { pk: 'PEDIDO', sk: p.id }, set: { estado: 'pagado', sesion: s.id, intent: s.payment_intent || null, cliente: p.cliente || datosCliente(s), historial: [...p.historial, { estado: 'pagado', fecha: iso() }] }, si: [['estado', '=', p.estado]] },
      { del: { pk: 'PEND', sk: p.id } },
      { put: { pk: 'CORREO', sk: p.id } },
      ...indiceCuenta(p.cliente || datosCliente(s), p.id),   // "Mis pedidos": solo se indexa lo pagado
      ...(s.payment_intent ? [{ put: { pk: 'PI', sk: s.payment_intent, pedido: p.id } }] : []),
      ...L.conStock(p.items).map((l) => (tarde
        ? { update: { pk: 'PIEZA', sk: l.pieza }, add: { libres: -l.q, vendidas: l.q }, si: [['retirada', '=', false], ['libres', '>=', l.q]] }
        : { update: { pk: 'PIEZA', sk: l.pieza }, add: { reservadas: -l.q, vendidas: l.q }, si: [['reservadas', '>=', l.q]] })),
    ]);
    if (!r.ok) {
      const actual = await leer(p.id);
      if (actual.estado === 'pagado') return enviarCorreos(p.id);
      if (tarde) return aRevisar(actual, s, 'Se cobró un pedido cuya reserva ya se había liberado y la pieza ya no está libre.');
      throw new Error('no se pudo registrar el pago de ' + p.id);
    }
    return enviarCorreos(p.id);
  }

  async function sesionVencida(s) {
    const p = await pedidoDeSesion(s);
    if (p && p.estado === PENDIENTE && s.status === 'expired') await liberar(p, 'expirado');
  }

  async function reembolso(cargo) {
    const m = cargo.payment_intent && (await store.get('PI', cargo.payment_intent));
    const p = m && (await leer(m.pedido));
    if (!p) return;
    const total = cargo.refunded === true;
    if (total && L.puedeCambiar(p.estado, 'reembolsado')) {
      await store.transact([{ update: { pk: 'PEDIDO', sk: p.id }, set: { estado: 'reembolsado', historial: [...p.historial, { estado: 'reembolsado', fecha: iso() }] }, si: [['estado', '=', p.estado]] }]);
    }
    await correo.enviar({ para: avisarA, asunto: `Reembolso ${total ? 'total' : 'parcial'} del pedido ${p.id}`, texto: 'La pieza NO vuelve a la venta sola: confirmar primero que la tienen de regreso.' });
  }

  async function disputa(d) {
    const m = d.payment_intent && (await store.get('PI', d.payment_intent));
    if (m) await correo.enviar({ para: avisarA, asunto: `DISPUTA en el pedido ${m.pedido}`, texto: 'Stripe abrió una disputa (contracargo). Responder desde su panel antes de la fecha límite.' });
  }

  /* ---------- correos ---------- */
  const resumen = (p) => p.items.map((l) => `- ${L.conTalla(l)}, de ${l.artistaNombre}${l.q > 1 ? ' x' + l.q : ''}: ${pesos(l.precio * l.q)}${l.enmarcar ? ' (enmarcado por cotizar, no cobrado)' : ''}`)
    .concat(`- ${p.envio.nombre}: ${p.envio.monto ? pesos(p.envio.monto) : 'gratis'}`, `Total cobrado: ${pesos(p.total)}`).join('\n');

  const direccion = (d) => (d ? [d.line1, d.interior && 'Int. ' + d.interior, d.colonia, d.line2, d.postal_code, d.city, d.state, d.country].filter(Boolean).join(', ') : 'no aplica');

  const obrasCorreo = (p) => p.items.map((l) => ({ img: l.img, titulo: L.conTalla(l, p.lang) + (l.q > 1 ? ' x' + l.q : ''), artista: l.artistaNombre, detalle: l.enmarcar ? (p.lang === 'en' ? 'Framing to be quoted (not charged)' : 'Enmarcado por cotizar (no cobrado)') : '', precio: pesos(l.precio * l.q) }));
  const entregaCorreo = (p) => [[L.envioTexto(p.envio.metodo, p.lang).nombre, p.envio.monto ? pesos(p.envio.monto) : p.lang === 'en' ? 'Free' : 'Gratis']];
  const horaMty = (s, lang) => new Date(s * 1000).toLocaleString(lang === 'en' ? 'en-US' : 'es-MX', { timeZone: 'America/Monterrey', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  /* resumen para quien compra en inglés; los correos internos siguen en español */
  const resumenEn = (p, total) => p.items.map((l) => `- ${L.conTalla(l, 'en')}, by ${l.artistaNombre}${l.q > 1 ? ' x' + l.q : ''}: ${pesos(l.precio * l.q)}${l.enmarcar ? ' (framing to be quoted, not charged)' : ''}`)
    .concat(`- ${L.envioTexto(p.envio.metodo, 'en').nombre}: ${p.envio.monto ? pesos(p.envio.monto) : 'free'}`, `${total}: ${pesos(p.total)}`).join('\n');
  const MARCO_EN = 'You asked for framing: we will quote it and send you the price to confirm. You have not been charged for it yet.';

  async function correosTransferencia(p) {
    const c = p.cliente, en = p.lang === 'en', seguir = enlace(p.seguimiento, p.lang), limite = horaMty(p.reservaHasta);
    const pasosTxt = `Haz tu transferencia por ${pesos(p.total)} y pon ${p.id} como concepto. Luego responde este correo con tu comprobante. Apartamos tu obra hasta el ${limite.replace(/\.$/, "")}.`
      + (p.items.some((l) => l.sobrePedido) ? ' ' + L.notaEnvio(p.envio.metodo, p.items, 'es') : '');
    const enviar = async (m) => { try { await correo.enviar(m); } catch (e) { console.error('correo', e.name); } };   // los datos también se ven en la página del pedido
    const hasta = horaMty(p.reservaHasta, 'en').replace(/\.$/, '');
    const pasosEn = `Make your transfer for ${pesos(p.total)} and use ${p.id} as the payment reference. Then reply to this email with your receipt. We are holding your artwork until ${hasta} (Monterrey time).`
      + (p.items.some((l) => l.sobrePedido) ? ' ' + L.notaEnvio(p.envio.metodo, p.items, 'en') : '');
    await enviar(en ? {
      para: c.correo, asunto: `CUCO ARTS: how to pay your order ${p.id}`,
      texto: `Thank you, ${c.nombre}. Your artwork is on hold.\n\n${resumenEn(p, 'Total to transfer')}\n\n${lineasBanco.join('\n')}\nReference: ${p.id}\n\n${pasosEn}\n\nTrack your order here (private link):\n${seguir}\n\nQuestions: hello@cucoarts.com\nCUCO ARTS`,
      html: plantilla({ urlBase, lang: 'en', titulo: 'Your artwork is on hold', saludo: `Thank you, ${c.nombre}. All that's left is your transfer.`, parrafos: [pasosEn],
        datos: { titulo: 'Bank transfer details', lineas: [...lineasBanco, 'Reference: ' + p.id, 'Amount: ' + pesos(p.total)] },
        pasos: ['On hold', 'Payment confirmed', 'Preparing', 'Delivery'], obras: obrasCorreo(p), cuentas: entregaCorreo(p), total: ['Total to transfer', pesos(p.total)],
        boton: { texto: 'View my order', url: seguir } }),
    } : {
      para: c.correo, asunto: `CUCO ARTS: datos para pagar tu pedido ${p.id}`,
      texto: `Gracias, ${c.nombre}. Apartamos tu obra.\n\n${resumen(p).replace('Total cobrado', 'Total a transferir')}\n\n${lineasBanco.join('\n')}\nConcepto: ${p.id}\n\n${pasosTxt}\n\nSigue tu pedido aquí (enlace privado):\n${seguir}\n\nDudas: hello@cucoarts.com\nCUCO ARTS`,
      html: plantilla({ urlBase, titulo: 'Tu obra está apartada', saludo: `Gracias, ${c.nombre}. Solo falta tu transferencia.`, parrafos: [pasosTxt],
        datos: { titulo: 'Datos para transferir', lineas: [...lineasBanco, 'Concepto: ' + p.id, 'Monto: ' + pesos(p.total)] },
        pasos: ['Apartada', 'Pago confirmado', 'Preparando', 'Entrega'], obras: obrasCorreo(p), cuentas: entregaCorreo(p), total: ['Total a transferir', pesos(p.total)],
        boton: { texto: 'Ver mi pedido', url: seguir } }),
    });
    await enviar({ para: avisarA, asunto: `Apartado por transferencia ${p.id}: ${pesos(p.total)}`, texto: `${resumen(p).replace('Total cobrado', 'Total por recibir')}\n\nComprador: ${c.nombre} · ${c.correo} · ${c.telefono}\nAún NO está pagado. Cuando veas el dinero en tu banco, confírmalo en el panel. Se libera solo el ${limite}.` });
  }

  async function enviarCorreos(id) {
    const p = await leer(id);
    if (!p || !(await store.get('CORREO', id))) return;
    const uno = async (campo, mensaje) => {
      const tomado = await store.transact([{ update: { pk: 'PEDIDO', sk: id }, set: { [campo]: true }, si: [[campo, '=', false]] }]);
      if (!tomado.ok) return;
      try { await correo.enviar(mensaje); }
      catch (e) { console.error('correo', e.name); await store.transact([{ update: { pk: 'PEDIDO', sk: id }, set: { [campo]: false } }]); }
    };
    const c = p.cliente || {};
    const seguir = enlace(await asegurarSeguimiento(p), p.lang), nota = L.notaEnvio(p.envio.metodo, p.items, p.lang);
    if (c.correo) await uno('correoCliente', p.lang === 'en' ? {
      para: c.correo, asunto: `CUCO ARTS: your order ${id} is confirmed`,
      html: plantilla({ urlBase, lang: 'en', titulo: "Thank you, it's yours", saludo: `${c.nombre ? c.nombre + ', we' : 'We'} received your payment.`,
        parrafos: [nota, ...(enmarcado(p) ? [MARCO_EN] : [])],
        pasos: ['Payment received', 'Preparing', 'Packed', L.ENVIOS[p.envio.metodo].entregaLocal ? 'Delivery' : 'On its way'], obras: obrasCorreo(p), cuentas: entregaCorreo(p), total: ['Total paid', pesos(p.total)],
        boton: { texto: 'Track my artwork', url: seguir }, nota: 'Order ' + id }),
      texto: `Thank you${c.nombre ? ', ' + c.nombre : ''}. We received your payment.\n\n${resumenEn(p, 'Total charged')}\n\n${nota}${enmarcado(p) ? '\n\n' + MARCO_EN : ''}\n\nTrack your artwork here (private link, don't share it):\n${seguir}\n\nQuestions: hello@cucoarts.com\nCUCO ARTS`,
    } : {
      para: c.correo, asunto: `CUCO ARTS: confirmamos tu pedido ${id}`,
      html: plantilla({ urlBase, titulo: 'Gracias, ya es tuya', saludo: `${c.nombre ? c.nombre + ', r' : 'R'}ecibimos tu pago.`,
        parrafos: [nota, ...(enmarcado(p) ? ['Pediste enmarcado: lo cotizamos y te enviamos el precio para que lo confirmes. Todavía no se te ha cobrado.'] : [])],
        pasos: ['Pago recibido', 'Preparando', 'Empacada', L.ENVIOS[p.envio.metodo].entregaLocal ? 'Entrega' : 'En camino'], obras: obrasCorreo(p), cuentas: entregaCorreo(p), total: ['Total pagado', pesos(p.total)],
        boton: { texto: 'Seguir mi obra', url: seguir }, nota: 'Pedido ' + id }),
      texto: `Gracias${c.nombre ? ', ' + c.nombre : ''}. Recibimos tu pago.\n\n${resumen(p)}\n\n${nota}${enmarcado(p) ? '\n\nPediste enmarcado: lo cotizamos y te enviamos el precio para que lo confirmes. Todavía no se te ha cobrado.' : ''}\n\nSigue tu obra aquí (enlace privado, no lo compartas):\n${seguir}\n\nDudas: hello@cucoarts.com\nCUCO ARTS`,
    });
    await uno('correoInterno', {
      para: avisarA, asunto: `Venta ${id}: ${pesos(p.total)}`,
      texto: `${resumen(p)}\n\nComprador: ${c.nombre || ''} · ${c.correo || ''} · ${c.telefono || ''}\nDirección: ${direccion(c.direccion)}\nCanal: ${p.canal}${p.ref ? ' (ref ' + p.ref + ')' : ''}\n\nReparto sobre la obra (sin envío ni comisiones):\n`
        + p.items.flatMap((l) => l.reparto.map((r) => `- ${r.beneficiario}: ${pesos(Math.round(l.precio * l.q * r.porcentaje) / 100)}`)).join('\n'),
    });
    const q = await leer(id);
    if (q.correoInterno && (q.correoCliente || !c.correo)) await store.transact([{ del: { pk: 'CORREO', sk: id } }]);
  }

  /* Respaldo por si el aviso no llega: pregunta a Stripe por cada pedido pendiente y reintenta correos. */
  async function conciliar({ minEdadSeg = 0 } = {}) {
    const res = { revisados: 0, pagados: 0, liberados: 0, errores: 0 };
    for (const { sk: id } of await store.query('PEND')) {
      const p = await leer(id);
      if (p && p.estado === TRANSFER) {
        if (seg() >= p.reservaHasta && await liberar(p, 'expirado')) {
          res.liberados++;
          await correo.enviar({ para: avisarA, asunto: `Se liberó el apartado ${id}`, texto: 'Pasó el plazo de la transferencia sin confirmarla. La obra volvió a la venta. Si el dinero sí llegó, escríbele a quien compró antes de que se venda.' }).catch((e) => console.error('correo', e.name));
        }
        continue;
      }
      if (!p || p.estado !== PENDIENTE) continue;
      const vencido = seg() >= p.reservaHasta;
      if (!vencido && seg() - Math.floor(Date.parse(p.creado) / 1000) < minEdadSeg) continue;
      res.revisados++;
      try {
        if (!p.sesion) {                   // se cayó antes de guardar la sesión; el comprador no recibió dirección de pago
          if (seg() >= p.reservaHasta + 60 && await liberar(p, 'expirado')) res.liberados++;
          continue;
        }
        let s = await stripe.leerSesion(p.sesion);
        if (s.status === 'open' && vencido) s = await stripe.expirarSesion(p.sesion);
        if (s.status === 'complete') { await cumplir(s); res.pagados++; }
        else if (s.status === 'expired' && await liberar(p, 'expirado')) res.liberados++;
      } catch (e) { res.errores++; console.error('conciliar', id, e.message); }
    }
    for (const { sk: id } of await store.query('CORREO')) await enviarCorreos(id).catch((e) => console.error('correo', id, e.message));
    return res;
  }

  /* Para la página de gracias: confirma contra la API (no contra lo que diga el navegador). Sin datos personales. */
  async function verSesion(sessionId) {
    if (!/^cs_(test_)?[A-Za-z0-9_]{8,200}$/.test(sessionId || '')) throw new L.ErrorTienda('sesion');
    const m = await store.get('SES', sessionId);
    if (!m) throw new L.ErrorTienda('sesion', 404);
    let p = await leer(m.pedido);
    if (p.estado === PENDIENTE || p.estado === 'expirado' || p.estado === 'cancelado') {
      const s = await stripe.leerSesion(sessionId);
      if (s.status === 'complete') await cumplir(s); else if (s.status === 'expired') await sesionVencida(s);
      p = await leer(m.pedido);
    }
    return { pedido: p.id, seguimiento: await asegurarSeguimiento(p), estado: p.estado, total: p.total, envio: p.envio, items: p.items.map((l) => ({ h: l.h, q: l.q, titulo: l.titulo, artistaNombre: l.artistaNombre, precio: l.precio, enmarcar: !!l.enmarcar, ...(l.talla ? { talla: l.talla } : {}), ...(l.sobrePedido ? { sobrePedido: true } : {}) })) };
  }

  /* Página de seguimiento. Nunca devuelve dirección, teléfono ni correo completos. */
  async function verSeguimiento(t) {
    const m = /^[A-Za-z0-9_-]{32}$/.test(t || '') && (await store.get('SEG', t));
    if (!m) throw new L.ErrorTienda('seguimiento', 404);
    let p = await leer(m.pedido);
    if (p.estado === PENDIENTE && p.sesion) {
      const s = await stripe.leerSesion(p.sesion).catch(() => null);
      if (s && s.status === 'complete') await cumplir(s); else if (s && s.status === 'expired') await sesionVencida(s);
      p = await leer(m.pedido);
    }
    const fechas = Object.fromEntries(p.historial.map((e) => [e.estado, e.fecha]));
    const metodo = p.envio.metodo;
    const pasos = [{ id: 'pedido', titulo: p.pago === 'transferencia' ? 'Obra apartada' : 'Pedido hecho', fecha: p.creado }]
      .concat(L.flujo(metodo).map((id) => ({ id, titulo: L.tituloPaso(id, metodo), fecha: fechas[id] || null })));
    const c = p.cliente || {};
    return {
      modo: stripe.modo, pedido: p.id, estado: p.estado, pasos, cobrado: !!fechas.pagado, cerrado: fechas[p.estado] || null,
      items: p.items.map((l) => ({ h: l.h, q: l.q, titulo: l.titulo, artistaNombre: l.artistaNombre, ...(l.talla ? { talla: l.talla } : {}), ...(l.sobrePedido ? { sobrePedido: true } : {}) })),
      total: p.total, envio: { metodo, nombre: p.envio.nombre, monto: p.envio.monto, ...pendienteDeEnvio(p) },
      transferencia: p.estado === TRANSFER ? { lineas: lineasBanco, concepto: p.id, total: p.total, hasta: p.reservaHasta } : null,
      enmarcado: enmarcado(p), guia: p.guia || null, nombre: c.nombre ? c.nombre.trim().split(/\s+/)[0] : null, correo: c.correo ? ocultar(c.correo) : null,
    };
  }

  /* Aviso de Stripe ya verificado. Si algo falla se lanza el error: Stripe lo reintenta. */
  async function procesarEvento(ev) {
    if (await store.get('EVT', ev.id)) return { duplicado: true };
    const o = ev.data.object;
    if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') await cumplir(o);
    else if (ev.type === 'checkout.session.expired') await sesionVencida(o);
    else if (ev.type === 'charge.refunded') await reembolso(o);
    else if (ev.type === 'charge.dispute.created') await disputa(o);
    await store.transact([{ put: { pk: 'EVT', sk: ev.id, tipo: ev.type, expira: seg() + EVT_DIAS * 86400 } }]);
    return { duplicado: false };
  }

  return { enviarCorreos, verSeguimiento, asegurarSeguimiento, enlace, sembrar, disponibilidad, reservaDe, crearCheckout, cancelar, cumplir, conciliar, verSesion, procesarEvento, anonimizar, anonimizarDiario };
}

module.exports = { RETENCION_DIAS, crearDominio, pendienteDeEnvio, enmarcado, pesos };

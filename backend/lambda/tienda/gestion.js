'use strict';

/* Operación de pedidos (panel). Lo usa solo el panel local: index.js no lo carga y ninguna Lambda lo expone.
 * Cada cambio es condicional sobre el estado anterior, así que dos clics no lo aplican dos veces. */

const crypto = require('crypto');
const L = require('./lib');
const { plantilla } = require('./correo');
const { pendienteDeEnvio, enmarcado, pesos } = require('./dominio');

const CERRADOS = ['cancelado', 'reembolsado'];
const texto = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
const cobrado = (p) => p.historial.some((e) => e.estado === 'pagado');

function crearGestion({ store, catalogo, correo, dominio, ahora = () => new Date() }) {
  const iso = () => ahora().toISOString();
  const leer = async (id) => { const p = await store.get('PEDIDO', String(id || '')); if (!p) throw new L.ErrorTienda('pedido', 404); return p; };

  async function cambiar(p, set, extra = []) {
    const r = await store.transact([{ update: { pk: 'PEDIDO', sk: p.id }, set, si: [['estado', '=', p.estado]] }, ...extra]);
    if (!r.ok) throw new L.ErrorTienda('cambio', 409);
  }
  const conEstado = (p, estado) => ({ estado, historial: [...p.historial, { estado, fecha: iso() }] });

  /* El que sigue en el recorrido de este pedido, o null si ya no avanza. */
  const siguiente = (p) => { const f = L.flujo(p.envio.metodo), i = f.indexOf(p.estado); return i >= 0 && i < f.length - 1 ? f[i + 1] : null; };
  const anterior = (p) => { const f = L.flujo(p.envio.metodo), i = f.indexOf(p.estado); return p.canal !== 'en_persona' && i > 0 ? f[i - 1] : null; };

  const limpiaGuia = (g) => {
    if (!g) return null;
    const out = { paqueteria: texto(g.paqueteria, 60), numero: texto(g.numero, 60), url: texto(g.url, 300) };
    if (out.url && !/^https:\/\/[^\s"'<>]+$/.test(out.url)) throw new L.ErrorTienda('enlace');
    return out.paqueteria || out.numero || out.url ? out : null;
  };

  /* es y en = [asunto, cuerpo]; sale en el idioma en que se hizo el pedido */
  async function avisar(p, es, en) {
    const c = p.cliente || {};
    if (!c.correo) return false;
    const ing = p.lang === 'en', [asunto, cuerpo] = ing ? en : es;
    const url = dominio.enlace(await dominio.asegurarSeguimiento(p), p.lang);
    await correo.enviar({ para: c.correo, asunto: `CUCO ARTS: ${asunto} (${p.id})`,
      texto: `${cuerpo}\n\n${ing ? 'Track your artwork here (private link)' : 'Sigue tu obra aquí (enlace privado)'}:\n${url}\n\n${ing ? 'Questions' : 'Dudas'}: hello@cucoarts.com\nCUCO ARTS`,
      html: plantilla({ urlBase: dominio.enlace('').replace(/#.*$/, ''), lang: p.lang, titulo: asunto.charAt(0).toUpperCase() + asunto.slice(1), parrafos: String(cuerpo).split('\n').filter(Boolean), boton: { texto: ing ? 'View my order' : 'Ver mi pedido', url }, nota: (ing ? 'Order ' : 'Pedido ') + p.id }) });
    return true;
  }

  async function avanzar(id, { guia, aviso = true, de } = {}) {
    const p = await leer(id);
    if (de && de !== p.estado) throw new L.ErrorTienda('cambio', 409);   // el panel mostraba otro estado
    const a = siguiente(p);
    if (!a || !L.puedeCambiar(p.estado, a)) throw new L.ErrorTienda('cambio', 409);
    const g = a === 'enviado' ? limpiaGuia(guia) : null;
    await cambiar(p, { ...conEstado(p, a), ...(g ? { guia: g } : {}) });
    const nuevo = await leer(id);
    let avisado = false;
    if (aviso && a === 'enviado') avisado = await avisar(nuevo, ['tu obra va en camino', 'Ya enviamos tu obra.' + (g ? `\nPaquetería: ${g.paqueteria || 'por confirmar'}\nGuía: ${g.numero || 'por confirmar'}${g.url ? '\nRastreo: ' + g.url : ''}` : '')],
      ['your artwork is on its way', 'We have shipped your artwork.' + (g ? `\nCarrier: ${g.paqueteria || 'to be confirmed'}\nTracking number: ${g.numero || 'to be confirmed'}${g.url ? '\nTracking link: ' + g.url : ''}` : '')]);
    if (aviso && a === 'listo_recoger') avisado = await avisar(nuevo, ['tu obra está lista', 'Tu obra está lista. Te escribimos para acordar el lugar y la hora.'], ['your artwork is ready', "Your artwork is ready. We'll email you to agree on a place and time."]);
    return { estado: a, avisado };
  }

  /* La transferencia se confirma a mano, cuando el dinero ya está en el banco. Marca las piezas como vendidas y manda la confirmación. */
  async function confirmarPago(id) {
    const p = await leer(id);
    if (p.estado !== 'pendiente_transferencia') throw new L.ErrorTienda('cambio', 409);
    await cambiar(p, conEstado(p, 'pagado'), [
      { del: { pk: 'PEND', sk: p.id } },
      { put: { pk: 'CORREO', sk: p.id } },
      { put: { pk: 'CTA#' + L.sha256(p.cliente.correo.toLowerCase()), sk: p.id } },
      ...L.conStock(p.items).map((l) => ({ update: { pk: 'PIEZA', sk: l.pieza }, add: { reservadas: -l.q, vendidas: l.q }, si: [['reservadas', '>=', l.q]] })),
    ]);
    await dominio.enviarCorreos(p.id);
    return { estado: 'pagado', avisado: true };
  }

  /* Sin pago: la obra vuelve a la venta. */
  async function liberarApartado(id) {
    const p = await leer(id);
    if (p.estado !== 'pendiente_transferencia') throw new L.ErrorTienda('cambio', 409);
    await cambiar(p, conEstado(p, 'cancelado'), [
      { del: { pk: 'PEND', sk: p.id } },
      ...L.conStock(p.items).map((l) => ({ update: { pk: 'PIEZA', sk: l.pieza }, add: { libres: l.q, reservadas: -l.q }, si: [['reservadas', '>=', l.q]] })),
    ]);
    return { estado: 'cancelado', avisado: await avisar(await leer(id), ['liberamos tu apartado', 'No registramos tu transferencia, así que la obra volvió a la venta. Si ya pagaste, responde este correo con tu comprobante.'],
      ['your hold was released', "We didn't receive your transfer, so the artwork is back on sale. If you already paid, reply to this email with your receipt."]) };
  }

  /* Para corregir un clic equivocado: borra la fecha del paso que se deshace. */
  async function regresar(id) {
    const p = await leer(id), a = anterior(p);
    if (!a) throw new L.ErrorTienda('cambio', 409);
    await cambiar(p, { estado: a, historial: p.historial.filter((e) => e.estado !== p.estado) });
    return { estado: a };
  }

  async function guardarGuia(id, guia) {
    const p = await leer(id);
    await cambiar(p, { guia: limpiaGuia(guia) });
    return {};
  }

  /* Cancelar o marcar reembolsado. El dinero se devuelve en el panel de Stripe; aquí solo se registra. */
  async function cerrar(id, estado, { aviso = true } = {}) {
    const p = await leer(id);
    if (!CERRADOS.includes(estado) || p.estado === 'pendiente_pago' || p.estado === 'pendiente_transferencia' || !L.puedeCambiar(p.estado, estado)) throw new L.ErrorTienda('cambio', 409);
    await cambiar(p, conEstado(p, estado));
    const avisado = aviso ? await avisar(await leer(id), ...(estado === 'cancelado'
      ? [['tu pedido se canceló', 'Cancelamos tu pedido. Te escribimos sobre tu pago.'], ['your order was cancelled', "We cancelled your order. We'll write to you about your payment."]]
      : [['registramos tu reembolso', 'Registramos el reembolso de tu pedido.'], ['your refund is recorded', 'We recorded the refund for your order.']])) : false;
    return { estado, avisado };
  }

  const regresaPiezas = (p) => L.conStock(p.items).map((l) => ({ update: { pk: 'PIEZA', sk: l.pieza }, add: { libres: l.q, vendidas: -l.q }, si: [['vendidas', '>=', l.q]] }));

  /* Las piezas de un pedido cerrado NO vuelven solas a la venta: se confirma aquí que ya se tienen de regreso. Una sola vez. */
  async function devolver(id) {
    const p = await leer(id);
    if (!CERRADOS.includes(p.estado) || !cobrado(p) || p.devuelta) throw new L.ErrorTienda('cambio', 409);
    const r = await store.transact([{ update: { pk: 'PEDIDO', sk: p.id }, set: { devuelta: true }, si: [['devuelta', 'no_existe']] }, ...regresaPiezas(p)]);
    if (!r.ok) throw new L.ErrorTienda('cambio', 409);
    return {};
  }

  async function envioFinal(id, { monto, cobrado: yaCobrado } = {}) {
    const p = await leer(id), e = L.ENVIOS[p.envio.metodo];
    if (!e || !e.porConfirmar) throw new L.ErrorTienda('cambio', 409);
    const n = monto === '' || monto === null || monto === undefined ? null : Number(monto);
    if (n !== null && (!Number.isInteger(n) || n < e.monto || (e.maximo && n > e.maximo) || n > 100000)) throw new L.ErrorTienda('monto', 400, { minimo: e.monto, maximo: e.maximo || null });
    await cambiar(p, { envioFinal: n, extraCobrado: n !== null && !!yaCobrado });
    return {};
  }

  /* Precio del enmarcado: se avisa al comprador cuando cambia. El cobro se hace aparte y aquí solo se marca. */
  async function cotizarMarco(id, { monto, cobrado: yaCobrado } = {}) {
    const p = await leer(id);
    if (!enmarcado(p) || !cobrado(p) || CERRADOS.includes(p.estado)) throw new L.ErrorTienda('cambio', 409);
    const n = Number(monto);
    if (!Number.isInteger(n) || n < 1 || n > 100000) throw new L.ErrorTienda('monto', 400);
    const nuevoPrecio = !p.marco || p.marco.precio !== n;
    await cambiar(p, { marco: { precio: n, cobrado: !!yaCobrado } });
    const obras = p.items.filter((l) => l.enmarcar).map((l) => l.titulo).join(', ');
    const avisado = nuevoPrecio && !yaCobrado ? await avisar(await leer(id), ['precio de tu enmarcado',
      `El enmarcado de ${obras} cuesta ${pesos(n)}. Todavía no se te ha cobrado: responde a hello@cucoarts.com para confirmarlo y te mandamos los datos para transferencia o una liga de pago. También puedes dejar la obra sin marco.`],
    ['your framing price', `Framing for ${obras} costs ${pesos(n)}. You have not been charged yet: reply to hello@cucoarts.com to confirm it and we will send you bank transfer details or a payment link. You can also keep the work unframed.`]) : false;
    return { avisado };
  }

  /* Venta en sala o exposición (efectivo o terminal): descuenta del mismo inventario que la web. Primero se marca, luego se cobra. */
  async function venderEnSala({ h, q = 1, exposicion } = {}) {
    const [base, talla] = String(h || '').split('|');            // playeras: «obra|talla»
    const o = Object.prototype.hasOwnProperty.call(catalogo.obras, base) ? catalogo.obras[base] : null;
    if (!o || (o.tallas ? !Object.prototype.hasOwnProperty.call(o.tallas, talla || '') : !!talla)) throw new L.ErrorTienda('obra_desconocida');
    if (!Number.isInteger(q) || q < 1 || q > 20) throw new L.ErrorTienda('cantidad');
    const id = 'SALA-' + new Date(ahora().getTime() - 6 * 3600000).toISOString().slice(2, 10).replace(/-/g, '') + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const fecha = iso();
    const r = await store.transact([
      { put: {
        pk: 'PEDIDO', sk: id, id, estado: 'entregado', creado: fecha, canal: 'en_persona', ref: null, exposicion: texto(exposicion, 80) || null,
        items: [{ h: base, q, pieza: talla ? o.pieza + '.' + talla : o.pieza, ...(talla ? { talla } : {}), ...(o.sobrePedido ? { sobrePedido: true } : {}), titulo: o.titulo, artista: o.artista, artistaNombre: o.autor, precio: o.precio, reparto: L.repartoNormal(o.artista) }],
        envio: { metodo: 'sala', nombre: 'Entregada en sala', monto: 0 }, subtotal: o.precio * q, total: o.precio * q, cliente: null,
        historial: [{ estado: 'pagado', fecha }, { estado: 'entregado', fecha }],
      }, si: [['pk', 'no_existe']] },
      ...(o.sobrePedido ? [] : [{ update: { pk: 'PIEZA', sk: talla ? o.pieza + '.' + talla : o.pieza }, add: { libres: -q, vendidas: q }, si: [['retirada', '=', false], ['libres', '>=', q]] }]),
    ]);
    if (!r.ok) throw new L.ErrorTienda('no_disponible', 409, { items: [h] });
    return { pedido: id };
  }

  async function anularSala(id) {
    const p = await leer(id);
    if (p.canal !== 'en_persona' || p.estado !== 'entregado') throw new L.ErrorTienda('cambio', 409);
    await cambiar(p, { ...conEstado(p, 'cancelado'), devuelta: true }, regresaPiezas(p));
    return { estado: 'cancelado' };
  }

  /* Solo ventas cobradas y vigentes. Sobre el precio de la obra: sin envío, comisiones del cobrador ni impuestos. */
  function reparto(pedidos) {
    const t = new Map();
    for (const p of pedidos) {
      if (!cobrado(p) || CERRADOS.includes(p.estado) || p.estado === 'revisar') continue;
      for (const l of p.items) for (const r of l.reparto) {
        const x = t.get(r.beneficiario) || { beneficiario: r.beneficiario, piezas: 0, ventas: 0, parte: 0 };
        x.piezas += l.q; x.ventas += l.precio * l.q; x.parte = Math.round((x.parte + l.precio * l.q * r.porcentaje / 100) * 100) / 100;
        t.set(r.beneficiario, x);
      }
    }
    return [...t.values()].sort((a, b) => b.parte - a.parte);
  }

  async function resumen() {
    const pedidos = (await store.query('PEDIDO')).sort((a, b) => b.creado.localeCompare(a.creado));
    const piezas = await store.query('PIEZA');
    return {
      pedidos: pedidos.map((p) => ({
        id: p.id, estado: p.estado, creado: p.creado, canal: p.canal, ref: p.ref, exposicion: p.exposicion, cliente: p.cliente, items: p.items,
        envio: { ...p.envio, ...pendienteDeEnvio(p), extraCobrado: !!p.extraCobrado, tope: (L.ENVIOS[p.envio.metodo] || {}).maximo || null },
        total: p.total, enmarcado: enmarcado(p), guia: p.guia || null, motivo: p.motivo || null, devuelta: !!p.devuelta, cobrado: cobrado(p), historial: p.historial,
        enlace: p.seguimiento ? dominio.enlace(p.seguimiento) : null, siguiente: siguiente(p), anterior: anterior(p),
      })),
      pasos: L.PASOS,
      reparto: reparto(pedidos),
      enVenta: piezas.filter((x) => !x.retirada && x.libres > 0 && catalogo.obras[x.obra]).map((x) => {
        const o = catalogo.obras[x.obra];
        return { h: x.talla ? o.h + '|' + x.talla : o.h, titulo: L.conTalla({ titulo: o.titulo, talla: x.talla }), autor: o.autor, precio: o.precio, libres: x.libres };
      }).concat(Object.values(catalogo.obras).filter((o) => o.sobrePedido && !o.oculta).flatMap((o) => Object.keys(o.tallas).map((t) => (
        { h: o.h + '|' + t, titulo: L.conTalla({ titulo: o.titulo, talla: t, sobrePedido: true }), autor: o.autor, precio: o.precio, libres: null })))).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es')),
    };
  }

  return { resumen, confirmarPago, liberarApartado, avanzar, regresar, guardarGuia, cerrar, devolver, envioFinal, cotizarMarco, venderEnSala, anularSala, pesos };
}

module.exports = { crearGestion };

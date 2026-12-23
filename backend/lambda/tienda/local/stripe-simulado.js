'use strict';

/* COBRADOR SIMULADO, SOLO LOCAL. No es Stripe: imita crear / leer / expirar sesiones y arma avisos firmados para poder
 * recorrer el flujo completo sin llave. No pide ni recibe datos de tarjeta. index.js nunca lo carga. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');
const L = require('../lib');

const copia = (x) => JSON.parse(JSON.stringify(x));

function crearSimulado({ archivo, urlPagina, ahora = () => new Date(), real = false } = {}) {   // «real» es solo para las pruebas del modo real
  const sesiones = new Map(archivo && fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, 'utf8')).map((s) => [s.id, s]) : []);
  const guardar = () => { if (archivo) { fs.mkdirSync(path.dirname(archivo), { recursive: true }); fs.writeFileSync(archivo, JSON.stringify([...sesiones.values()])); } };
  const buscar = (id) => { const s = sesiones.get(id); if (!s) throw new Error('Stripe simulado: no existe la sesión'); return s; };
  const azar = () => crypto.randomBytes(12).toString('hex');

  return {
    modo: real ? 'real' : 'simulado',
    async crearSesion(p, idem) {
      for (const s of sesiones.values()) if (s.idem === idem) return copia(s);
      const total = p.line_items.reduce((t, l) => t + l.price_data.unit_amount * l.quantity, 0)
        + (p.shipping_options ? p.shipping_options[0].shipping_rate_data.fixed_amount.amount : 0);
      const id = 'cs_test_sim_' + azar();
      const s = {
        id, idem, object: 'checkout.session', status: 'open', payment_status: 'unpaid', livemode: real, currency: 'mxn', amount_total: total,
        client_reference_id: p.client_reference_id, metadata: p.metadata, expires_at: p.expires_at, payment_intent: null, customer_details: null,
        url: urlPagina ? urlPagina(id) : 'simulado://' + id, params: p,
      };
      sesiones.set(id, s); guardar();
      return copia(s);
    },
    async leerSesion(id) { return copia(buscar(id)); },
    async expirarSesion(id) {
      const s = buscar(id);
      if (s.status !== 'open') throw new Error('Stripe simulado: la sesión no está abierta');
      s.status = 'expired'; guardar();
      return copia(s);
    },
    /* lo que en Stripe haría la persona en la página de pago */
    pagar(id, cliente = {}) {
      const s = buscar(id);
      if (s.status !== 'open') throw new Error('Stripe simulado: la sesión no está abierta');
      if (Math.floor(ahora().getTime() / 1000) >= s.expires_at) { s.status = 'expired'; guardar(); throw new Error('Stripe simulado: la sesión ya venció'); }
      s.status = 'complete'; s.payment_status = 'paid'; s.payment_intent = 'pi_test_sim_' + azar();
      s.customer_details = { email: cliente.correo || 'comprador@example.com', name: cliente.nombre || 'Persona de Prueba', phone: '+520000000000' };
      if (s.params.shipping_address_collection) s.collected_information = { shipping_details: { name: s.customer_details.name, address: { line1: 'Calle de prueba 1', city: 'Monterrey', state: 'NL', postal_code: '64000', country: s.params.shipping_address_collection.allowed_countries[0] } } };
      guardar();
      return copia(s);
    },
    ver: (id) => copia(buscar(id)),
    aviso(tipo, objeto, secreto) {
      const crudo = JSON.stringify({ id: 'evt_test_sim_' + azar(), object: 'event', type: tipo, livemode: real, data: { object: objeto } });
      return { body: crudo, headers: { 'stripe-signature': L.firmar(crudo, secreto, Math.floor(ahora().getTime() / 1000)) } };
    },
  };
}

module.exports = { crearSimulado };

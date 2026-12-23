'use strict';

/* Única pieza que habla con el cobrador (API de Stripe con fetch, sin SDK). Para cambiar de proveedor se reemplaza este
 * archivo conservando crearSesion / leerSesion / expirarSesion. */

const L = require('./lib');

const API = 'https://api.stripe.com/v1';
const VERSION = '2026-12-16.endive';   // versión que mostraba la documentación el 22-dic-2026

function crearStripe(llave, pedir = fetch, modo = 'prueba') {
  L.exigirLlave(llave, modo);
  async function llamar(metodo, ruta, cuerpo, idem) {
    const r = await pedir(API + ruta, {
      method: metodo,
      headers: {
        Authorization: 'Bearer ' + llave, 'Stripe-Version': VERSION,
        ...(cuerpo ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idem ? { 'Idempotency-Key': idem } : {}),
      },
      body: cuerpo ? L.formEncode(cuerpo) : undefined,
      signal: AbortSignal.timeout(12000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {                        // solo tipo, código y parámetro: las llaves se borran del mensaje antes de anotarlo
      const e = j.error || {};
      throw new Error(`Stripe ${r.status} ${e.type || ''} ${e.code || ''} ${e.param || ''} ${String(e.message || '').replace(/\b(sk|rk|pk|whsec)_[A-Za-z0-9_*]+/g, '[llave]').slice(0, 200)}`.trim());
    }
    return j;
  }
  const id = (s) => encodeURIComponent(s);
  return {
    modo,
    crearSesion: (params, idem) => llamar('POST', '/checkout/sessions', params, idem),
    leerSesion: (s) => llamar('GET', '/checkout/sessions/' + id(s)),
    expirarSesion: (s) => llamar('POST', `/checkout/sessions/${id(s)}/expire`),
  };
}

module.exports = { crearStripe, VERSION };

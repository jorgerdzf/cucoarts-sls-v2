'use strict';

/* Fotos propias: cambia la dirección de Shopify por la copia en cucoarts.com/fotos (infra/cloudfront/fotos.js las sube).
 * fotos.json es la lista «dirección de Shopify -> nombre del archivo». Una foto sin copia conserva la de Shopify.
 * Una foto que cambie se sube con nombre nuevo o versión nueva (v2): el navegador la guarda un año. */

const NOMBRES = require('./fotos.json');
const WEB = 'https://cucoarts.com';
const BASE = '/fotos/v1';

/* datos.js: ruta relativa a la versión «web»; la tienda elige de ahí el tamaño (foto.js). */
const paraWeb = (u) => (Object.prototype.hasOwnProperty.call(NOMBRES, u) ? `${BASE}/web/${NOMBRES[u]}.webp` : u);

/* catalogo.json (correos y Stripe): dirección completa del JPEG, porque Outlook de escritorio no muestra WebP. */
const paraCorreo = (u) => {
  const m = String(u || '').match(/^\/fotos\/v1\/web\/(.+)\.webp$/);
  return m ? `${WEB}${BASE}/correo/${m[1]}.jpg` : u;
};

module.exports = { paraWeb, paraCorreo };

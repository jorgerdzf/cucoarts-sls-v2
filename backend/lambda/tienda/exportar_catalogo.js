'use strict';

/* Genera catalogo.json (lo que el servidor considera verdad: precio y unidades) a partir del datos.js de la tienda.
 * Solo datos públicos del catálogo.  Uso: node exportar_catalogo.js <ruta a datos.js> */

const fs = require('fs'), path = require('path'), vm = require('vm');

const { paraCorreo } = require('./fotos_propias');

const origen = process.argv[2];
if (!origen) { console.error('Uso: node exportar_catalogo.js <ruta a datos.js>'); process.exit(1); }
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(origen, 'utf8'), ctx);
const { obras, artistas, generado } = ctx.window.CUCO;

/* Envío económico: solo obra en papel sin marco. Si la técnica no lo dice claro, viaja por DHL. */
const enPapel = (o) => o.marco !== 'incluido' && /papel|cartulina|linograbado|serigraf|risograf|aguafuerte|punta seca/i.test(o.tecnica || '') && !/tela|panel|escultura|relieve|objeto/i.test(o.tecnica || '');

const out = {};
for (const o of obras) {
  if (!(o.precio > 0) || !Number.isInteger(o.precio)) throw new Error('precio inválido: ' + o.h);
  out[o.h] = {
    h: o.h, pieza: 'p-' + o.h, titulo: o.t, artista: o.a, autor: o.autor || artistas[o.a].nombre, precio: o.precio,
    unidades: o.disp ? Math.max(1, o.stock || 1) : 0, img: o.imgs[0] ? paraCorreo(o.imgs[0].u) : null, ...(enPapel(o) ? { economico: true } : {}),
    ...(/escultura|relieve|objeto|acero/i.test(o.tecnica || '') ? { sinMarco: true } : {}),
  };
}
/* una obra que ya no venga en el origen NO desaparece: se queda archivada, sin unidades */
const destino = path.join(__dirname, 'catalogo.json');
if (fs.existsSync(destino)) for (const [h, o] of Object.entries(JSON.parse(fs.readFileSync(destino, 'utf8')).obras)) if (!out[h]) out[h] = { ...o, unidades: 0 };
fs.writeFileSync(destino, JSON.stringify({ generado, obras: out }, null, 1) + '\n');
const l = Object.values(out);
console.log({ obras: l.length, disponibles: l.filter((o) => o.unidades > 0).length, conVariasUnidades: l.filter((o) => o.unidades > 1).length, envioEconomico: l.filter((o) => o.unidades > 0 && o.economico).length });

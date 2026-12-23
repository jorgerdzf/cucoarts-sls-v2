'use strict';

/* Genera catalogo.json (lo que el servidor considera verdad: precio y unidades) a partir del datos.js de la tienda.
 * Solo datos públicos del catálogo.  Uso: node exportar_catalogo.js <ruta a datos.js> */

const fs = require('fs'), path = require('path');
const { leerDatos, exportar, escribirCatalogo } = require('./catalogo_panel');

const origen = process.argv[2];
if (!origen) { console.error('Uso: node exportar_catalogo.js <ruta a datos.js>'); process.exit(1); }
const destino = path.join(__dirname, 'catalogo.json');
const cat = exportar(leerDatos(fs.readFileSync(origen, 'utf8')), fs.existsSync(destino) ? JSON.parse(fs.readFileSync(destino, 'utf8')) : null);
fs.writeFileSync(destino, escribirCatalogo(cat));
const l = Object.values(cat.obras);
console.log({ obras: l.length, disponibles: l.filter((o) => o.unidades > 0).length, conVariasUnidades: l.filter((o) => o.unidades > 1).length, envioEconomico: l.filter((o) => o.unidades > 0 && o.economico).length });

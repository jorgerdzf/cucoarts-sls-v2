'use strict';

/* Sugerencias de dirección a partir de calle y número (Amazon Location, Autocomplete).
 * El proveedor recibe lo que escribió el comprador y devuelve etiquetas:
 *   "Calle Miguel Hidalgo 101, García Centro, 66000 García, NL, México"
 * El comprador elige y confirma: aquí no se guarda nada de lo que escribe.
 *
 * Términos de Amazon: lo que devuelve Autocomplete solo se muestra. Lo que se va a guardar en un pedido
 * se pide aparte, al elegir, con GetPlace e IntendedUse=Storage (4 USD por 1,000). */

const L = require('./lib');

const AREA_MTY = [-100.75, 25.35, -99.90, 25.98];
const CENTRO_MTY = [-100.3161, 25.6866];
const MAX_HORA_IP = 20, MAX_DIA = 100, MAX_ELEGIR_DIA = 25;   // tope bajo pedido por Roberto; cada búsqueda son 2 consultas

/* Dos consultas: primero el área de Monterrey y después todo México. */
const consultas = (q) => [
  { QueryText: q, Filter: { BoundingBox: AREA_MTY }, MaxResults: 5, Language: 'es' },
  { QueryText: q, BiasPosition: CENTRO_MTY, Filter: { IncludeCountries: ['MEX'] }, MaxResults: 5, Language: 'es' },
];

function interpretar(etiqueta, q) {
  const partes = String(etiqueta || '').split(',').map((p) => p.trim()).filter(Boolean);
  const i = partes.findIndex((p) => /^\d{5}\s+\S/.test(p));
  if (i < 1) return null;                                   // sin código postal no sirve para cotizar el envío
  const [, postal_code, city] = /^(\d{5})\s+(.*)$/.exec(partes[i]);
  let line1 = partes[0];
  const numero = /(?:^|\s)#?(\d{1,6}[A-Za-z]?)(?=\s|,|$)/.exec(String(q || '').split(',')[0]);
  if (numero && !/\d/.test(line1)) line1 += ' ' + numero[1];   // encontró la calle pero no el número: se conserva el escrito
  const estado = partes[i + 1] || '';
  return { line1, colonia: i > 1 ? partes[i - 1] : '', postal_code, city, state: estado === 'NL' ? 'Nuevo León' : estado };
}

function crearDirecciones({ proveedor, store, ahora = () => new Date() }) {
  const seg = () => Math.floor(ahora().getTime() / 1000);
  const dia = () => ahora().toISOString().slice(0, 10);
  async function contar(que, ip, maxDia) {
    if (ip && (await store.sumar('LIMD', que + '|ip|' + L.sha256(ip) + '|' + Math.floor(seg() / 3600), seg() + 7200)) > MAX_HORA_IP) throw new L.ErrorTienda('limite', 429);
    if ((await store.sumar('LIMD', que + '|dia|' + dia(), seg() + 2 * 86400)) > maxDia) throw new L.ErrorTienda('limite', 429);
  }
  const activo = () => { if (!proveedor) throw new L.ErrorTienda('sin_direcciones', 404); };

  async function buscar(texto, ip) {
    activo();
    const q = L.limpio(texto, 100);
    if (q.length < 5 || !/\p{L}/u.test(q)) return { sugerencias: [] };
    await contar('buscar', ip, MAX_DIA);
    const vistas = new Map();
    for (const lista of await Promise.all(consultas(q).map(proveedor.buscar))) {
      for (const r of lista) {
        const d = interpretar(r.etiqueta, q), llave = d && [d.line1, d.colonia, d.postal_code].join('|').toLowerCase();
        if (d && r.id && !vistas.has(llave)) vistas.set(llave, { id: r.id, ...d });
      }
    }
    return { sugerencias: [...vistas.values()].slice(0, 6) };
  }
  /* la elegida: esta respuesta sí se puede guardar */
  async function elegir(id, texto, ip) {
    activo();
    if (!/^[A-Za-z0-9_=-]{10,600}$/.test(String(id || ''))) throw new L.ErrorTienda('direccion');
    await contar('elegir', ip, MAX_ELEGIR_DIA);
    const d = interpretar(await proveedor.lugar(String(id)), L.limpio(texto, 100));
    if (!d) throw new L.ErrorTienda('direccion');
    return { direccion: d };
  }
  return { buscar, elegir, activo: !!proveedor };
}

/* En Lambda. */
function proveedorAWS(region) {
  const { GeoPlacesClient, AutocompleteCommand, GetPlaceCommand } = require('@aws-sdk/client-geo-places');
  const cliente = new GeoPlacesClient({ region });
  return {
    buscar: async (params) => ((await cliente.send(new AutocompleteCommand(params))).ResultItems || []).map(sugerencia),
    lugar: async (id) => ((await cliente.send(new GetPlaceCommand({ PlaceId: id, IntendedUse: 'Storage', Language: 'es' }))).Address || {}).Label,
  };
}
const sugerencia = (r) => ({ id: r.PlaceId, etiqueta: r.Address && r.Address.Label });

module.exports = { crearDirecciones, interpretar, proveedorAWS, sugerencia, consultas };

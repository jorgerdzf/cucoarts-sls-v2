'use strict';

/* Catálogo = base (datos.js, hoy desde Shopify) + cambios del panel (cambios.json). De ahí salen datos.js (tienda) y
 * catalogo.json (lo que cobra el servidor). La disponibilidad en vivo sigue siendo la de las piezas del almacén.
 * Aquí solo hay reglas puras: lo usan el panel local, build_datos.js y exportar_catalogo.js. No va en las Lambdas. */

const { paraCorreo } = require('./fotos_propias');

const CABECERA = '/* Generado por backend/lambda/tienda/build_datos.js. No editar a mano. */';
const IMPRESA = /grabado|serigraf|litograf|risograf|linograb|aguafuerte|aguatinta|punta seca|placa perdida|impres|print|etching|silkscreen/i;

/* datos.js puede venir de S3: no se ejecuta. Se quita «window.CUCO=» y el resto tiene que ser JSON. */
function leerDatos(texto) {
  const m = /^\s*(?:\/\*[\s\S]*?\*\/\s*)*window\.CUCO\s*=([\s\S]*?);?\s*$/.exec(texto);
  if (!m) throw new Error('datos.js no tiene el formato esperado');
  return JSON.parse(m[1]);
}
const escribirDatos = (datos, cabecera = CABECERA) => cabecera + '\nwindow.CUCO=' + JSON.stringify(datos) + ';\n';

/* medidas: «A × B cm» (o A × B × C) y «N cm de diámetro». El texto no dice cuál es ancho: se deduce de la foto. */
function dimsDe(medidas, img) {
  const d = String(medidas || '').match(/^([\d.]+)\s*(?:cm\s*)?[×x]\s*([\d.]+)(?:\s*[×x]\s*([\d.]+))?\s*cm$/);
  const dia = String(medidas || '').match(/^([\d.]+)\s*cm de diámetro$/);
  if (dia) return { w: +dia[1], h: +dia[1], redonda: true };
  if (!d) return null;
  let w = +d[1], h = +d[2];
  const r = img ? (img.width || img.w) / (img.height || img.h) : 1;
  if ((r > 1.05 && w < h) || (r < .95 && w > h)) [w, h] = [h, w];
  return { w, h, fondo: d[3] ? +d[3] : 0, dudosa: w !== h && r >= .95 && r <= 1.05 };
}

const estadoDe = (o) => (o.oculta ? 'oculta' : o.disp ? 'disponible' : 'vendida');

/* Obra y artista creados en el panel: los mismos campos que arma build_datos.js. */
const obraVacia = (h, fecha) => ({ h, t: null, a: null, autor: null, colab: null, precio: null, disp: true, stock: 1, tecnica: null, cat: null, medidas: null, dims: null,
  impresa: false, edicion: null, marco: null, hecho: null, enrollada: false, imgs: [], cert: null, husky: false, url: 'https://cucoarts.com/tienda/index.html#/obra/' + h, fecha });
const artistaNuevo = (slug, a) => ({ slug, nombre: a.nombre, ubicacion: a.ubicacion || '', tagline: null, intro: a.intro || '', ig: a.ig || null,
  retrato: null, retratoAlt: 'Retrato de ' + a.nombre, mini: null, encargo: false, mural: false, perfil: null, eventos: [], murales: [], episodios: [] });

/* Aplica los cambios del panel sobre una copia de los datos. Repetirlo no altera nada.
 * cambios = { <obra>: {campos}, _artistas: { <slug>: {...} } }; una obra con «nueva» (su fecha de alta) se crea si no está. */
function aplicar(datos, cambios) {
  const out = JSON.parse(JSON.stringify(datos));
  const porId = new Map(out.obras.map((o) => [o.h, o]));
  for (const [slug, a] of Object.entries((cambios && cambios._artistas) || {})) if (!out.artistas[slug]) out.artistas[slug] = artistaNuevo(slug, a);
  for (const [h, c] of Object.entries(cambios || {})) {
    if (h === '_artistas') continue;
    let o = porId.get(h);
    if (!o) {
      if (!c.nueva) continue;
      o = obraVacia(h, c.nueva); out.obras.push(o); porId.set(h, o);
    }
    if (c.imgs) o.imgs = c.imgs.map((i) => ({ ...i }));
    const cambia = (k) => c[k] !== undefined && (c[k] || null) !== (o[k] || null);
    if (cambia('a')) o.autor = null;
    const medidas = cambia('medidas'), tecnica = cambia('tecnica') || cambia('cat');
    for (const k of ['t', 'a', 'precio', 'tecnica', 'cat', 'medidas', 'marco', 'hecho']) if (cambia(k)) o[k] = c[k] || null;
    if (medidas) o.dims = dimsDe(o.medidas, o.imgs[0]);
    if (tecnica) o.impresa = IMPRESA.test(o.tecnica || '') || ['grabado', 'serigrafia'].includes(o.cat);
    if (c.ubic !== undefined) { if (c.ubic) o.ubic = c.ubic; else delete o.ubic; }
    if (c.estado === 'oculta') { o.oculta = true; if (c.nueva && c.unidades) o.stock = c.unidades; }
    else if (c.estado === 'vendida') { delete o.oculta; o.disp = false; o.stock = 0; }
    else if (c.estado === 'disponible') { delete o.oculta; o.disp = true; o.stock = c.unidades || Math.max(1, o.stock || 1); }
    else if (c.unidades && o.disp) o.stock = c.unidades;
    /* playeras: las existencias van por talla y de ahí salen stock y disponible */
    if (c.tallas) o.tallas = { ...c.tallas };
    if (c.sobrePedido !== undefined) { if (c.sobrePedido) o.sobrePedido = true; else delete o.sobrePedido; }
    if (o.sobrePedido) { o.disp = true; o.stock = 0; }
    else if (o.tallas) {
      if (c.estado === 'vendida') o.tallas = Object.fromEntries(Object.keys(o.tallas).map((t) => [t, 0]));
      o.stock = Object.values(o.tallas).reduce((n, x) => n + x, 0);
      o.disp = o.stock > 0;
    }
  }
  return out;
}

/* Envío económico: solo obra en papel sin marco. Si la técnica no lo dice claro, viaja por DHL. */
const enPapel = (o) => o.marco !== 'incluido' && /papel|cartulina|linograbado|serigraf|risograf|aguafuerte|punta seca/i.test(o.tecnica || '') && !/tela|panel|escultura|relieve|objeto/i.test(o.tecnica || '');

const sinExistencias = (tallas) => Object.fromEntries(Object.keys(tallas).map((t) => [t, 0]));

/* Lo que el servidor considera verdad. Una obra que ya no venga NO desaparece: se queda archivada, sin unidades. */
function exportar(datos, previo) {
  const out = {};
  for (const o of datos.obras) {
    if (!(o.precio > 0) || !Number.isInteger(o.precio)) throw new Error('precio inválido: ' + o.h);
    out[o.h] = {
      h: o.h, pieza: 'p-' + o.h, titulo: o.t, artista: o.a, autor: o.autor || datos.artistas[o.a].nombre, precio: o.precio,
      unidades: o.sobrePedido ? 0 : o.disp ? Math.max(1, o.stock || 1) : 0, ...(o.tallas ? { tallas: { ...o.tallas }, sinMarco: true } : {}), ...(o.sobrePedido ? { sobrePedido: true } : {}), img: o.imgs[0] ? paraCorreo(o.imgs[0].u) : null, ...(enPapel(o) ? { economico: true } : {}),
      ...(/escultura|relieve|objeto|acero/i.test(o.tecnica || '') ? { sinMarco: true } : {}),
      ...(o.ubic ? { ubic: o.ubic } : {}), ...(o.oculta ? { oculta: true } : {}),      // ubic = fuera de México: no se cobra en línea
    };
  }
  for (const [h, o] of Object.entries((previo && previo.obras) || {})) if (!out[h]) out[h] = { ...o, unidades: 0, ...(o.tallas ? { tallas: sinExistencias(o.tallas) } : {}) };
  return { generado: datos.generado, obras: out };
}
const escribirCatalogo = (cat) => JSON.stringify(cat, null, 1) + '\n';

module.exports = { sinExistencias, CABECERA, IMPRESA, leerDatos, escribirDatos, dimsDe, estadoDe, aplicar, exportar, escribirCatalogo };

'use strict';

/* Catálogos de productos para Google Merchant Center y Meta, hechos con el mismo catálogo de la tienda.
 * Van en el bucket de fotos (ruta /fotos/*): https://cucoarts.com/fotos/catalogo/google.xml y …/meta.xml
 * Solo obras disponibles, no ocultas, en México (sin «ubic») y sin artículos de prueba. «Subir a internet» los rehace.
 *
 *   node feed.js generar <panel_datos>            escribe panel_datos/feed/ en esta PC; no toca AWS
 *   node feed.js subir   <panel_datos>            primera vez: lee lo publicado y las piezas, sube fotos JPEG y los XML
 *   node feed.js ids     <panel_datos> <archivo>  conserva los id de Shopify: lee la descarga de productos de Merchant Center
 */

const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { execFile } = require('child_process');
const C = require('../catalogo_panel');
const T = require('../tarifas.json');
const { DIAS_PEDIDO } = require('../lib');

const SITIO = 'https://cucoarts.com';
const LLAVES = { google: 'fotos/catalogo/google.xml', meta: 'fotos/catalogo/meta.xml' };
const FOTOS = 'fotos/v1/feed/';
const MAX_FOTOS = 5;
const PRUEBA = /prueba.*no comprar|^prueba-de-pago/i;
/* Google usa «in_stock»; Meta documenta «in stock». */
const DISPONIBLE = { google: 'in_stock', meta: 'in stock' };

const limpio = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\s+/g, ' ').trim();
const esc = (s) => limpio(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const corta = (s, n) => { const a = Array.from(limpio(s)); return a.length <= n ? a.join('') : a.slice(0, n - 1).join('').trim() + '…'; };

/* Google admite 50 caracteres de id: el nombre de la obra si cabe; si no, recortado con una huella. */
function idDe(h) {
  if (/^[a-z0-9-]{1,50}$/.test(h)) return h;
  const base = h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 41);
  return base + '-' + crypto.createHash('sha1').update(h).digest('hex').slice(0, 8);
}
const nombreFoto = (u) => (/^\/fotos\/v1\/web\/([^/]+)\.webp$/.exec(u || '') || [])[1];

/* envío nacional más caro que puede tocarle a la obra: Google nunca debe mostrar menos de lo que se cobra */
const envioDe = (datos, o) => (o.tallas ? T.playera_nacional.monto : C.exportar({ ...datos, obras: [o] }).obras[o.h].economico ? T.economico.monto : T.nacional.monto);

function productos(datos, { disponible = (o) => !!o.disp, ids = {} } = {}) {
  return datos.obras
    .filter((o) => !o.oculta && !o.ubic && o.precio > 0 && !PRUEBA.test(o.h) && !PRUEBA.test(o.t || '') && disponible(o))
    .flatMap((o) => {
      const autor = o.autor || datos.artistas[o.a].nombre;
      const titulo = corta([`${o.t} – ${autor}`, [o.tecnica, o.medidas].filter(Boolean).join(', ')].filter(Boolean).join(' | '), 150);
      const frases = [o.tallas ? `«${o.t}», playera de ${autor} en la tienda CUCO ARTS de Monterrey.` : `«${o.t}», obra de ${autor}, artista en la tienda CUCO ARTS de Monterrey.`,
        o.tecnica && (o.tallas ? `${o.tecnica}.` : `Técnica: ${o.tecnica}.`), o.tallas && o.colab && `Diseño: ${o.colab}.`, o.medidas && `Medidas: ${o.medidas}.`,
        o.marco && `Marco: ${o.marco}.`, o.sobrePedido && `Sobre pedido: entrega en ${DIAS_PEDIDO} días hábiles.`, o.hecho && `Hecha en ${o.hecho}.`, 'Envíos a todo México.'];
      const base = {
        h: o.h, id: ids[o.h] || idDe(o.h), titulo, descripcion: corta(frases.filter(Boolean).join(' '), 5000),
        enlace: `${SITIO}/tienda/obra/${encodeURIComponent(o.h)}.html`, precio: `${o.precio.toFixed(2)} MXN`, marca: corta(autor, 70),
        envio: `${envioDe(datos, o).toFixed(2)} MXN`, fotos: o.imgs.map((i) => nombreFoto(i.u)).filter(Boolean).slice(0, MAX_FOTOS),
        categoria: o.tallas ? '212' : /escultura|relieve|objeto|acero/i.test(o.tecnica || '') ? '' : '500044', tipo: o.cat || '',
      };
      if (!o.tallas) return [base];
      /* ropa: un producto por talla con existencias, agrupados; con una sola talla se conserva el id de siempre */
      const todas = Object.keys(o.tallas);
      /* el id del historial se queda en la talla M (o en la única); las demás llevan -TALLA */
      const principal = todas.includes('M') ? 'M' : todas[0];
      return todas.filter((t) => o.sobrePedido || o.tallas[t] > 0).map((t) => ({ ...base, ...(o.sobrePedido ? { preparacion: DIAS_PEDIDO } : {}), id: t === principal ? base.id : corta(base.id, 50 - t.length - 1).replace('…', '') + '-' + t,
        grupo: todas.length === 1 ? '' : base.id, talla: t, color: o.color || '', titulo: corta(`${titulo} | Talla ${t}`, 150) }));
    });
}

function xml(lista, canal) {
  const g = (k, v) => (v ? `<g:${k}>${esc(v)}</g:${k}>` : '');
  const foto = (n) => `${SITIO}/${FOTOS}${encodeURIComponent(n)}.jpg`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>CUCO ARTS</title>
<link>${SITIO}/tienda/index.html</link>
<description>Obra de artistas de Monterrey</description>
${lista.map((p) => '<item>' + [g('id', p.id), g('title', p.titulo), g('description', p.descripcion), g('link', p.enlace), g('image_link', foto(p.fotos[0])),
    ...p.fotos.slice(1).map((n) => g('additional_image_link', foto(n))), g('availability', DISPONIBLE[canal]), g('price', p.precio), g('condition', 'new'), g('brand', p.marca),
    g('identifier_exists', 'no'), g('google_product_category', p.categoria), g('product_type', p.tipo),
    g('item_group_id', p.grupo), canal === 'google' ? g('max_handling_time', p.preparacion) : '', g('size', p.talla), g('color', p.color), ...(p.talla ? [g('gender', 'unisex'), g('age_group', 'adult')] : []),
    `<g:shipping><g:country>MX</g:country><g:service>Nacional</g:service><g:price>${p.envio}</g:price></g:shipping>`].join('') + '</item>').join('\n')}
</channel>
</rss>
`;
}

let python;
function correrPython(args) {
  const candidatos = python ? [python] : [process.env.PANEL_PYTHON, 'python', 'py'].filter(Boolean);
  return new Promise((ok, mal) => {
    const intenta = (i) => {
      if (i >= candidatos.length) return mal(new Error('no encuentro Python con Pillow'));
      execFile(candidatos[i], ['-I', path.join(__dirname, 'feed_jpg.py'), ...args], { encoding: 'utf8', timeout: 600000, windowsHide: true }, (e, salida) => {
        let r = null;
        try { r = JSON.parse(salida); } catch (x) { /* no es Python */ }
        if (!r || r.error) return intenta(i + 1);
        python = candidatos[i]; ok(r);
      });
    };
    intenta(0);
  });
}

/* Los tamaños «zoom» viven en la carpeta del panel (fotos nuevas) y en fotos_web, su vecina (las de siempre). */
const fuentesDe = (carpeta) => [path.join(carpeta, 'fotos'), path.join(carpeta, '..', 'fotos_web')];
async function crearJpg(nombres, carpeta, destino) {
  const trabajos = [];
  for (const n of nombres) {
    const origen = fuentesDe(carpeta).map((d) => path.join(d, 'zoom', n + '.webp')).find((f) => fs.existsSync(f));
    if (origen) trabajos.push([origen, path.join(destino, n + '.jpg')]);
  }
  const hechas = new Set(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuco-feed-')), lista = path.join(dir, 'lista.json');
  try {
    for (let i = 0; i < trabajos.length; i += 100) {       // por tandas: la primera vez son cientos y cada llamada tiene límite de tiempo
      const tanda = trabajos.slice(i, i + 100);
      fs.writeFileSync(lista, JSON.stringify(tanda));
      const malos = new Set((await correrPython([lista])).mal);
      for (const [o, d] of tanda) if (!malos.has(o)) hechas.add(path.basename(d, '.jpg'));
      if (trabajos.length > 100) console.log(`fotos para los catálogos: ${Math.min(i + 100, trabajos.length)} de ${trabajos.length}`);
    }
    return hechas;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const leerIds = (carpeta) => { const f = path.join(carpeta, 'feed_ids.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };
const escribirLocal = (carpeta, lista) => {
  const dir = path.join(carpeta, 'feed');
  fs.mkdirSync(dir, { recursive: true });
  return Object.fromEntries(Object.keys(LLAVES).map((canal) => { const t = xml(lista, canal); fs.writeFileSync(path.join(dir, canal + '.xml'), t); return [canal, t]; }));
};

/* Sube las fotos que falten y después los XML (nunca un XML que apunte a fotos que no están). Un catálogo vacío no se sube. */
async function publicarFeed({ nube, datos, disponible, carpeta, generarJpg = crearJpg }) {
  const lista = productos(datos, { disponible, ids: leerIds(carpeta) });
  const hay = new Set((await nube.listar(FOTOS)).map((k) => path.posix.basename(k, '.jpg')));
  const faltan = [...new Set(lista.flatMap((p) => p.fotos))].filter((n) => !hay.has(n));
  if (faltan.length) {
    const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'cuco-jpg-'));
    try {
      const hechas = await generarJpg(faltan, carpeta, destino);
      if (hechas.size) await nube.subirCarpeta(destino, FOTOS);
      for (const n of hechas) hay.add(n);
    } finally { fs.rmSync(destino, { recursive: true, force: true }); }
  }
  const completos = lista.map((p) => ({ ...p, fotos: p.fotos.filter((n) => hay.has(n)) })).filter((p) => p.fotos.length);
  const sinFoto = lista.length - completos.length;
  if (!completos.length) throw new Error('el catálogo saldría vacío; no se sube');
  const textos = escribirLocal(carpeta, completos);
  for (const [canal, llave] of Object.entries(LLAVES)) await nube.escribir(llave, textos[canal], 'application/xml; charset=utf-8', 'public, max-age=3600');
  return { productos: completos.length, sinFoto };
}

/* Descarga de productos de Merchant Center (TSV o CSV con columnas id y link) -> { obra: id } */
function idsDeExportacion(texto) {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const sep = lineas[0].includes('\t') ? '\t' : ',';
  const campos = (l) => (sep === '\t' ? l.split('\t') : [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"')));
  const cab = campos(lineas[0]).map((c) => c.trim().toLowerCase());
  const i = cab.indexOf('id'), j = cab.indexOf('link');
  if (i < 0 || j < 0) throw new Error('el archivo necesita las columnas id y link');
  const out = {};
  for (const l of lineas.slice(1)) {
    const f = campos(l), m = /\/products\/([^/?#]+)/.exec(f[j] || '');
    if (!m || !f[i]) continue;
    let h = m[1];
    try { h = decodeURIComponent(h); } catch (e) { /* ya venía sin codificar */ }
    out[h.toLowerCase()] = f[i].trim();
  }
  return out;
}

async function main([orden, carpeta, archivo]) {
  if (!['generar', 'subir', 'ids'].includes(orden) || !carpeta) return console.log('Uso: node feed.js generar|subir <panel_datos>  |  node feed.js ids <panel_datos> <descarga de Merchant Center>');
  const dir = path.resolve(carpeta);
  const local = () => C.leerDatos(fs.readFileSync(path.join(dir, 'datos.js'), 'utf8'));
  if (orden === 'ids') {
    const nuevos = idsDeExportacion(fs.readFileSync(archivo, 'utf8'));
    fs.writeFileSync(path.join(dir, 'feed_ids.json'), JSON.stringify(nuevos, null, 1) + '\n');
    return console.log(`${Object.keys(nuevos).length} id guardados en feed_ids.json`);
  }
  if (orden === 'generar') {
    const lista = productos(local(), { ids: leerIds(dir) });
    const nombres = [...new Set(lista.flatMap((p) => p.fotos))];
    const hechas = await crearJpg(nombres, dir, path.join(dir, 'feed', 'img'));
    escribirLocal(dir, lista);
    return console.log(`${lista.length} productos y ${hechas.size} de ${nombres.length} fotos en ${path.join(dir, 'feed')} (no se subió nada)`);
  }
  const { crearNube } = require('./nube');
  const nube = crearNube();
  const conf = await nube.configuracion();
  const publicado = await nube.leer('fotos/catalogo/datos.js');     // lo que está en internet; sin publicación previa, lo del panel
  const piezas = new Map((await nube.store(conf.tabla, conf.modo).query('PIEZA')).map((p) => [p.sk, p]));
  const r = await publicarFeed({ nube, carpeta: dir, datos: publicado ? C.leerDatos(publicado) : local(),
    disponible: (o) => { const p = piezas.get('p-' + o.h); return p ? !p.retirada && p.libres > 0 : !!o.disp; } });
  console.log(`Listo: ${r.productos} productos${r.sinFoto ? `, ${r.sinFoto} sin foto quedaron fuera` : ''}.\n${SITIO}/${LLAVES.google}\n${SITIO}/${LLAVES.meta}`);
}

module.exports = { productos, xml, publicarFeed, idsDeExportacion, idDe, crearJpg, LLAVES };

if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error('No se pudo:', e.message); process.exit(1); });

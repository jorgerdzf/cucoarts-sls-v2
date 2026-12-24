'use strict';

/* Una página por obra (/tienda/obra/<obra>.html) con su título, vista previa y datos estructurados, más su sitemap.
 * Las genera el panel al subir a internet. Solo dicen lo que está en el catálogo. Mientras la tienda esté en prueba
 * llevan noindex y sin analítica. */

const fs = require('fs'), path = require('path'), vm = require('vm');

const SITIO = 'https://cucoarts.com';
const GA = 'G-D2Z3H4FNSQ';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (u) => (/^https:\/\//.test(u) ? u : SITIO + u);
const jpg = (u) => abs(u.replace(/^\/fotos\/v1\/web\/(.+)\.webp$/, '/fotos/v1/correo/$1.jpg'));      // las vistas previas no siempre leen WebP
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const direccion = (h, lang = 'es') => `${SITIO}${lang === 'en' ? '/en' : ''}/tienda/obra/${encodeURIComponent(h)}.html`;
/* Inglés: los mismos valores de datos.js con el diccionario de la tienda (public/tienda/en.js). Los títulos no se traducen. */
const DICCIONARIO = path.join(__dirname, '../../../frontend/public/tienda/en.js');
function ingles() {
  const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(DICCIONARIO, 'utf8'), ctx);
  const D = ctx.window.CUCO_EN.datos;
  const dato = (s) => {
    if (!s) return s;
    if (Object.prototype.hasOwnProperty.call(D, s)) return D[s];
    const m = /^(.*?)( · .*)$/.exec(s);
    return m ? dato(m[1]) + m[2] : s.replace(/ cm de diámetro$/, ' cm diameter');
  };
  return dato;
}
const TXT = {
  es: { por: 'de ', filas: ['Técnica', 'Medidas', 'Marco', 'Hecha en', 'Ubicada en', 'Tallas'], vendida: 'Ya encontró casa', sinTalla: 'Agotada', pedido: 'Sobre pedido · 10 días hábiles', playera: (t, a) => `«${t}», playera de ${a}`, agotada: 'Ya no está disponible', obra: (t, a) => `«${t}», obra de ${a}`, ver: 'Ver en la tienda', cotizar: 'Cotizar envío', comprar: 'Ver y comprar', volver: '← Todas las obras', logo: 'CUCO ARTS, ir a las obras', ligas: ['Envíos', 'Devoluciones', 'Contacto'], idioma: 'English', locale: 'es-MX' },
  en: { por: 'by ', filas: ['Medium', 'Dimensions', 'Frame', 'Made in', 'Located in', 'Sizes'], vendida: 'Sold', sinTalla: 'Sold out', pedido: 'Made to order · 10 business days', playera: (t, a) => `“${t}”, T-shirt by ${a}`, agotada: 'No longer available', obra: (t, a) => `“${t}”, artwork by ${a}`, ver: 'View in the store', cotizar: 'Request a shipping quote', comprar: 'View and buy', volver: '← All works', logo: 'CUCO ARTS, go to the works', ligas: ['Shipping', 'Returns', 'Contact'], idioma: 'Español', locale: 'en' },
};
const MARCO_EN = { incluido: 'Included', opcional: 'Optional', 'no incluido': 'Not included' };
const NOMBRE = /^[^/\\?#%.\s"<>|:*]+$/;      // hay obras con emoji en el nombre; fuera solo lo que no puede ser archivo

function pagina(datos, o, { disponible, real, lang = 'es', dato = (s) => s }) {
  const T = TXT[lang], base = lang === 'en' ? '/en/tienda' : '/tienda', otro = lang === 'en' ? 'es' : 'en';
  const a = datos.artistas[o.a], autor = dato(o.autor || a.nombre), url = direccion(o.h, lang);
  const precio = '$' + o.precio.toLocaleString('en-US') + ' MXN';
  const titulo = `${o.t}, ${T.por}${autor} · CUCO ARTS`;
  const desc = [(o.tallas ? T.playera : T.obra)(o.t, autor), o.sobrePedido ? T.pedido : '', dato(o.tecnica), dato(o.medidas), disponible ? precio : T.agotada].filter(Boolean).join('. ') + '.';
  const fotos = o.imgs.slice(0, 6).map((i) => abs(i.u));
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: o.t, sku: o.h, url, description: desc, ...(fotos.length ? { image: fotos } : {}),
    brand: { '@type': 'Brand', name: 'CUCO ARTS' }, creator: { '@type': 'Person', name: autor },
    offers: { '@type': 'Offer', url, price: o.precio, priceCurrency: 'MXN', availability: 'https://schema.org/' + (!disponible ? 'SoldOut' : o.sobrePedido ? 'MadeToOrder' : 'InStock'), itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'CUCO ARTS' } },
  };
  const valores = [dato(o.tecnica), dato(o.medidas), lang === 'en' ? MARCO_EN[o.marco] || o.marco : o.marco, o.hecho, dato(o.ubic), o.tallas ? Object.keys(o.tallas).filter((t) => o.sobrePedido || o.tallas[t] > 0).join(', ') : ''];
  const filas = T.filas.map((k, i) => [k, valores[i]]).filter((f) => f[1]);
  const ga = real ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","${GA}");
gtag("event","view_item",${json({ currency: 'MXN', value: o.precio, items: [{ item_id: o.h, item_name: o.t, item_brand: autor, price: o.precio }] })});</script>\n` : '';
  return `<!doctype html>
<html lang="${T.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${real ? '' : '<meta name="robots" content="noindex,nofollow">\n'}<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="es" href="${esc(direccion(o.h))}">
<link rel="alternate" hreflang="en" href="${esc(direccion(o.h, 'en'))}">
<link rel="alternate" hreflang="x-default" href="${esc(direccion(o.h))}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="CUCO ARTS">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
${o.imgs[0] ? `<meta property="og:image" content="${esc(jpg(o.imgs[0].u))}">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}<script type="application/ld+json">${json(ld)}</script>
<link rel="stylesheet" href="/tienda/estilo.css">
<script>try{var t=localStorage.getItem("cucoarts-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
${ga}</head>
<body>
<header class="top">
  <div class="w top-in">
    <a class="logo" href="${base}/index.html#/" aria-label="${T.logo}"></a>
    <a class="etq" href="${base}/index.html#/">/tienda</a>
    <a class="mono" style="margin-left:auto" lang="${otro}" href="${esc(direccion(o.h, otro).slice(SITIO.length))}" onclick="try{localStorage.setItem('cucoarts-lang','${otro}')}catch(e){}">${T.idioma}</a>
  </div>
</header>
<main class="w">
  <div class="migas mono"><a href="${base}/index.html#/">${T.volver}</a></div>
  <article class="ficha">
   <div class="galeria">${o.imgs[0] ? `<img src="${esc(o.imgs[0].u)}" alt="${esc(`${o.t}, ${T.por}${autor}`)}" style="display:block;width:100%;height:auto">` : ''}</div>
   <div class="info">
    <div><h1>${esc(o.t)}</h1><p class="por">${T.por}${esc(autor)}</p></div>
    <p class="${disponible ? 'precio' : 'casa grande'}">${disponible ? precio : o.tallas ? T.sinTalla : T.vendida}</p>${disponible && o.sobrePedido ? `\n    <p><b>${T.pedido}</b></p>` : ''}
    <dl class="bondades">${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <a class="comprar" href="${base}/index.html#/obra/${esc(o.h)}">${!disponible ? T.ver : o.ubic ? T.cotizar : T.comprar}</a>
    <p class="mono mut"><a href="${base}/envios.html">${T.ligas[0]}</a> · <a href="${base}/devoluciones.html">${T.ligas[1]}</a> · <a href="${base}/contacto.html">${T.ligas[2]}</a></p>
   </div>
  </article>
</main>
<footer class="pie"></footer>
<script src="/sitio/pie.js" data-en="footer.pie" data-origen="tienda"></script>
</body>
</html>
`;
}

/* { '<obra>.html': html, 'sitemap.xml': xml }. Las ocultas no tienen página. disponible(o) sale de las piezas. */
function generar(datos, { disponible = (o) => !!o.disp, real = false, lang = 'es' } = {}) {
  const dato = lang === 'en' ? ingles() : (s) => s;
  const visibles = datos.obras.filter((o) => !o.oculta && NOMBRE.test(o.h));
  const out = Object.fromEntries(visibles.map((o) => [o.h + '.html', pagina(datos, o, { disponible: disponible(o), real, lang, dato })]));
  out['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + visibles.map((o) => `  <url><loc>${esc(direccion(o.h, lang))}</loc></url>`).join('\n') + '\n</urlset>\n';
  return out;
}

module.exports = { generar, direccion };

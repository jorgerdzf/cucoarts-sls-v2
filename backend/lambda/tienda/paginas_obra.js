'use strict';

/* Una página por obra (/tienda/obra/<obra>.html) con su título, vista previa y datos estructurados, más su sitemap.
 * Las genera el panel al subir a internet. Solo dicen lo que está en el catálogo. Mientras la tienda esté en prueba
 * llevan noindex y sin analítica. */

const SITIO = 'https://cucoarts.com';
const GA = 'G-D2Z3H4FNSQ';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (u) => (/^https:\/\//.test(u) ? u : SITIO + u);
const jpg = (u) => abs(u.replace(/^\/fotos\/v1\/web\/(.+)\.webp$/, '/fotos/v1/correo/$1.jpg'));      // las vistas previas no siempre leen WebP
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const direccion = (h) => `${SITIO}/tienda/obra/${encodeURIComponent(h)}.html`;
const NOMBRE = /^[^/\\?#%.\s"<>|:*]+$/;      // hay obras con emoji en el nombre; fuera solo lo que no puede ser archivo

function pagina(datos, o, { disponible, real }) {
  const a = datos.artistas[o.a], autor = o.autor || a.nombre, url = direccion(o.h);
  const precio = '$' + o.precio.toLocaleString('en-US') + ' MXN';
  const titulo = `${o.t}, de ${autor} · CUCO ARTS`;
  const desc = [`«${o.t}», obra de ${autor}`, o.tecnica, o.medidas, disponible ? precio : 'Ya no está disponible'].filter(Boolean).join('. ') + '.';
  const fotos = o.imgs.slice(0, 6).map((i) => abs(i.u));
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: o.t, sku: o.h, url, description: desc, ...(fotos.length ? { image: fotos } : {}),
    brand: { '@type': 'Brand', name: 'CUCO ARTS' }, creator: { '@type': 'Person', name: autor },
    offers: { '@type': 'Offer', url, price: o.precio, priceCurrency: 'MXN', availability: 'https://schema.org/' + (disponible ? 'InStock' : 'SoldOut'), itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'CUCO ARTS' } },
  };
  const filas = [['Técnica', o.tecnica], ['Medidas', o.medidas], ['Marco', o.marco], ['Hecha en', o.hecho], ['Ubicada en', o.ubic]].filter((f) => f[1]);
  const ga = real ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config","${GA}");
gtag("event","view_item",${json({ currency: 'MXN', value: o.precio, items: [{ item_id: o.h, item_name: o.t, item_brand: autor, price: o.precio }] })});</script>\n` : '';
  return `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${real ? '' : '<meta name="robots" content="noindex,nofollow">\n'}<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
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
    <a class="logo" href="/tienda/index.html#/" aria-label="CUCO ARTS, ir a las obras"></a>
    <a class="etq" href="/tienda/index.html#/">/tienda</a>
  </div>
</header>
<main class="w">
  <div class="migas mono"><a href="/tienda/index.html#/">← Todas las obras</a></div>
  <article class="ficha">
   <div class="galeria">${o.imgs[0] ? `<img src="${esc(o.imgs[0].u)}" alt="${esc(`${o.t}, de ${autor}`)}" style="display:block;width:100%;height:auto">` : ''}</div>
   <div class="info">
    <div><h1>${esc(o.t)}</h1><p class="por">de ${esc(autor)}</p></div>
    <p class="${disponible ? 'precio' : 'casa grande'}">${disponible ? precio : 'Ya encontró casa'}</p>
    <dl class="bondades">${filas.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <a class="comprar" href="/tienda/index.html#/obra/${esc(o.h)}">${!disponible ? 'Ver en la tienda' : o.ubic ? 'Cotizar envío' : 'Ver y comprar'}</a>
    <p class="mono mut"><a href="/tienda/envios.html">Envíos</a> · <a href="/tienda/devoluciones.html">Devoluciones</a> · <a href="/tienda/contacto.html">Contacto</a></p>
   </div>
  </article>
</main>
</body>
</html>
`;
}

/* { '<obra>.html': html, 'sitemap.xml': xml }. Las ocultas no tienen página. disponible(o) sale de las piezas. */
function generar(datos, { disponible = (o) => !!o.disp, real = false } = {}) {
  const visibles = datos.obras.filter((o) => !o.oculta && NOMBRE.test(o.h));
  const out = Object.fromEntries(visibles.map((o) => [o.h + '.html', pagina(datos, o, { disponible: disponible(o), real })]));
  out['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + visibles.map((o) => `  <url><loc>${esc(direccion(o.h))}</loc></url>`).join('\n') + '\n</urlset>\n';
  return out;
}

module.exports = { generar, direccion };

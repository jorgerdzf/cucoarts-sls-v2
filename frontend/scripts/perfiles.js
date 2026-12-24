/* Perfiles de artista y directorio en español e inglés. La fuente son los archivos de public/artistas (ya no el
   prototipo ni Shopify). Uso, desde frontend/:  node scripts/perfiles.js [--datos <datos.js o URL>]
   Genera: datos/<artista>-obras.json (respaldo de la tienda viva), datos/en/*.json (con scripts/perfiles/es-en.json),
   las páginas /artistas/<artista> y /en/artistas/<artista>, y el directorio en inglés.
   Para editar: textos en datos/<artista>.json y su traducción en es-en.json; plantilla en este archivo, perfil.css y
   perfil-app.js. No editar a mano las páginas generadas. No publica nada. */
const fs = require('fs');
const path = require('path');
const VIVA = require('../public/artistas/viva.js');
const DIRECTORIO = require('./perfiles/directorio.js');

const PUB = path.join(__dirname, '..', 'public');
const ART = path.join(PUB, 'artistas');
const SITE = 'https://cucoarts.com';
const lee = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const escribe = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const recorta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, Math.max(c.lastIndexOf(' '), 40)).replace(/[,;:.\s]+$/, '') + '…'; };

/* claves que no son texto para leer */
const SIN_TRADUCIR = new Set(['nombre', 'ig', 'retrato', 'retrato_mini', 'img', 'img2', 'url', 'yt', 'enlace', 'whatsapp', 'maps', 'hex', 'tinta', 'tel', 'dir', 'completa', 'obra', 'coleccion', 'estado', 'z', 'e', 'id', 'slug', 'color', 'anfitrion', 'anfitrion_nombre', 'municipio', 'relacion', 'episodio', 'rol', 'fecha', 'dur', 'playlist', 'logo', 'foto_estudio', '_nota', 'acento', 'notas', 'fuente_zonas']);

function traductor(dic) {
  const falta = new Set();
  const traduce = (v, k) => {
    if (typeof v === 'string') {
      if (SIN_TRADUCIR.has(k)) return v;
      if (Object.prototype.hasOwnProperty.call(dic, v)) return dic[v];
      if (/[a-záéíóúñ]{3}.* .*[a-záéíóúñ]{3}/i.test(v)) falta.add(v);   // frases; nombres y títulos sueltos se quedan
      return v;
    }
    if (Array.isArray(v)) return v.map((x) => traduce(x, k));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([kk, x]) => [kk, SIN_TRADUCIR.has(kk) && typeof x === 'object' ? x : traduce(x, kk)]));
    return v;
  };
  return { traduce, falta };
}

const L = {
  es: { pre: '', titulo: (n, c) => `${n} · Artista en ${c} · CUCO ARTS`, locale: 'es_MX', alt: (n, c) => `Retrato de ${n}, artista de ${c}`, trabajo: 'Artista', col: 'Ir a la tienda', generico: 'Perfil de artista · CUCO ARTS', genericoDesc: 'Perfil de artista en CUCO ARTS: conoce su historia, compra obra original o encarga una pieza.' },
  en: { pre: '/en', titulo: (n, c) => `${n} · Artist in ${c} · CUCO ARTS`, locale: 'en_US', alt: (n, c) => `Portrait of ${n}, artist from ${c}`, trabajo: 'Artist', col: 'Go to the store', generico: 'Artist profile · CUCO ARTS', genericoDesc: 'Artist profile on CUCO ARTS: discover their story, buy original work or commission a piece.' },
};
const GA = "<script>(function(){var h=location.hostname;if(h!=='cucoarts.com'&&h!=='www.cucoarts.com')return;if(navigator.doNotTrack==='1'||window.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;var s=document.createElement('script');s.async=1;s.src='https://www.googletagmanager.com/gtag/js?id=G-D2Z3H4FNSQ';document.head.appendChild(s);window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','G-D2Z3H4FNSQ')})();</script>";
/* quien eligió inglés (cucoarts-lang) pasa a la página en inglés, igual que en la tienda */
const AL_INGLES = '<script>try{if(localStorage.getItem("cucoarts-lang")==="en"&&/^\\/artistas(\\/|$)/.test(location.pathname))location.replace("/en"+location.pathname+location.search+location.hash)}catch(e){}</script>';
/* el modo elegido se pone antes de pintar */
const TEMA = '<script>try{var t=localStorage.getItem("cucoarts-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>';
const alternas = (ruta) => [['es', SITE + ruta], ['en', SITE + '/en' + ruta], ['x-default', SITE + ruta]].map(([l, u]) => `<link rel="alternate" hreflang="${l}" href="${u}">`).join('\n');

/* una página de perfil: solo cabecera propia (SEO) y el cascarón; el contenido lo pinta perfil-app.js */
function pagina(lang, p) {
  const T = L[lang];
  let meta = `<title>${esc(T.generico)}</title>\n<meta name="description" content="${esc(T.genericoDesc)}">`;
  let noscript = '';
  if (p) {
    const ruta = '/artistas/' + p.slug;
    const url = SITE + T.pre + ruta, og = `${SITE}/artistas/og/${p.slug}.jpg`;
    const title = T.titulo(p.nombre, p.ciudad), desc = recorta(p.intro, 155);
    const ld = { '@context': 'https://schema.org', '@type': 'Person', name: p.nombre, url, image: og, description: desc, jobTitle: T.trabajo, homeLocation: { '@type': 'Place', name: p.ciudad === 'Monterrey' ? 'Monterrey, Nuevo León, México' : p.ciudad + ', México' } };
    if (p.ig) ld.sameAs = ['https://www.instagram.com/' + p.ig + '/'];
    meta = `<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
${alternas(ruta)}
<meta property="og:site_name" content="CUCO ARTS">
<meta property="og:locale" content="${T.locale}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(T.alt(p.nombre, p.ciudad))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${og}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
    noscript = `<noscript><div class="w"><h1>${esc(p.nombre)}</h1><p>${esc(p.intro)}</p><p><a href="${T.pre}/tienda/index.html">${T.col}</a></p></div></noscript>`;
  }
  return `<!doctype html>
<!-- Generado por frontend/scripts/perfiles.js. No editar a mano. -->
<html lang="${lang}" data-cuco-lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${lang === 'es' ? AL_INGLES + '\n' : ''}${meta}
${TEMA}
<link rel="stylesheet" href="/artistas/perfil.css">
${GA}
</head>
<body>
<main id="app">${noscript}<div class="esq" aria-hidden="true"><i class="r"></i><span><i class="n"></i><i class="z"></i></span><span class="g"><i></i><i></i><i></i><i></i></span></div></main>
<noscript><style>.esq{display:none}</style></noscript>

${lang === 'en' ? '<script src="/tienda/en.js"></script>\n' : ''}<script src="/artistas/i18n.js"></script>
<script src="/artistas/viva.js"></script>
<script src="/artistas/moneda.js"></script>
<script src="/artistas/perfil-app.js"></script>
<script src="/sitio/arriba.js" defer></script>
<!-- cabecera y pie comunes del sitio -->
<script src="/artistas/sitio/sitio.js" data-tag="/artistas" data-tag-href="${T.pre}/artistas" defer></script>
</body>
</html>
`;
}

async function catalogo(origen) {
  if (/^https?:/.test(origen)) { const r = await fetch(origen); if (!r.ok) throw new Error(origen + ' ' + r.status); return VIVA.leeCatalogo(await r.text()); }
  return VIVA.leeCatalogo(fs.readFileSync(origen, 'utf8'));
}

async function main() {
  const i = process.argv.indexOf('--datos');
  const origen = i > 0 ? process.argv[i + 1] : SITE + '/fotos/catalogo/datos.js';
  const cat = await catalogo(origen);
  const DIR = path.join(ART, 'datos');
  const slugs = fs.readdirSync(DIR).filter((f) => /^[a-z0-9-]+\.json$/.test(f) && !/-obras\.json$|^(zonas|resis77e|donde-verlo)\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();

  /* 1. respaldo de obras: precio, disponibilidad y fotos de hoy */
  for (const s of slugs) {
    const f = path.join(DIR, s + '-obras.json');
    const previo = fs.existsSync(f) ? lee(f) : {};
    if (cat.artistas[s]) escribe(f, JSON.stringify({ ...previo, obras: VIVA.obrasDe(cat, s, previo.obras) }));
  }

  /* 2. inglés */
  const { traduce, falta } = traductor(lee(path.join(__dirname, 'perfiles', 'es-en.json')));
  for (const n of [...slugs, 'resis77e', 'zonas']) { const d = traduce(lee(path.join(DIR, n + '.json'))); if (n === 'zonas') delete d.fuente; /* nota interna */ escribe(path.join(DIR, 'en', n + '.json'), JSON.stringify(d)); }

  /* 3. páginas */
  const indice = lee(path.join(ART, 'indice.json')).artistas;
  for (const lang of ['es', 'en']) {
    const base = path.join(PUB, L[lang].pre.slice(1), 'artistas');
    for (const s of slugs) {
      const A = lee(path.join(DIR, lang === 'en' ? 'en' : '', s + '.json'));
      const x = indice.find((a) => a.slug === s) || {};
      escribe(path.join(base, s, 'index.html'), pagina(lang, { slug: s, nombre: A.nombre, intro: A.intro, ig: x.ig, ciudad: x.ciudad || 'Monterrey' }));
    }
  }
  escribe(path.join(ART, 'index.html'), pagina('es'));

  escribe(path.join(PUB, 'tienda', 'perfiles.js'), '/* Generado por frontend/scripts/perfiles.js: artistas con página propia. */\nwindow.CUCO_PERFILES=' + JSON.stringify(slugs) + ';\n');

  /* 4. directorio */
  const es = path.join(ART, 'directorio', 'index.html');
  const d = DIRECTORIO(fs.readFileSync(es, 'utf8'), { alternas: alternas('/artistas'), alIngles: AL_INGLES });
  escribe(es, d.es);
  escribe(path.join(PUB, 'en', 'artistas', 'directorio', 'index.html'), d.en);

  console.log(`Perfiles: ${slugs.length} en es y en, directorio en es y en. Catálogo del ${cat.generado}.`);
  if (falta.size) console.log(`Sin traducción (${falta.size}; se ven en español):\n  ` + [...falta].map((t) => t.slice(0, 100)).join('\n  '));
  if (d.falta.length) console.log('Directorio, textos que ya no están: ' + d.falta.join(' | '));
}

module.exports = { pagina, traductor };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });

// CloudFront Function (runtime cloudfront-js-2.0), evento "viewer-request" de la distribución E3G9CP7MGP91LC (cucoarts.com).
// Hace cuatro cosas, en este orden:
//   1. www.cucoarts.com  → 301 a https://cucoarts.com (una sola dirección por página, sin contenido duplicado).
//   2a. Rutas renombradas (/mty_vs_art → /ripple/mty, con sus archivos y la consulta ?utm_…) → 301 a la nueva.
//   2. Páginas retiradas (/Cities, /Services, /Faq…) → 301 a la portada (o a /privacidad).
//   3. Rutas del sitio (/en, /husky, /en/husky, /murales, /en/murals, /arte-por-encargo, /en/custom-art, /privacidad, /mty, /mty/arte-urbano) → sirve el HTML prerenderizado de esa ruta
//      (build/<ruta>/index.html, generado por frontend/scripts/prerender.js). Mayúsculas o barra final → 301 a la forma canónica.
//   3b. /certificado/CA-AAAA-NNN (certificado de autenticidad) → /certificado/index.html (la página lee el número de la dirección).
//   3b2. /artistas (directorio de artistas) → /artistas/directorio/index.html (regla KNOWN).
//   3c. /artistas/<nombre> (perfil de artista) → /artistas/index.html (la página lee el nombre de la dirección).
//   4. Todo lo demás pasa tal cual: archivos con extensión (js, css, imágenes…), /rob (archivo sin extensión en el bucket) y la
//      raíz. Una dirección que no existe llega a S3 sin archivo y CloudFront responde con /404.html y estado 404 real.
// Si agregas una ruta nueva a la app: agrégala en KNOWN, en frontend/scripts/prerender.js y en seoShared.js.

var APEX = 'https://cucoarts.com';

var KNOWN = {
  '/en': '/en/index.html',
  '/husky': '/husky/index.html',
  '/en/husky': '/en/husky/index.html',
  '/murales': '/murales/index.html',
  '/en/murals': '/en/murals/index.html',
  '/arte-por-encargo': '/arte-por-encargo/index.html',
  '/en/custom-art': '/en/custom-art/index.html',
  '/descubre-monterrey': '/descubre-monterrey/index.html',
  '/en/discover-monterrey': '/en/discover-monterrey/index.html',
  '/privacidad': '/privacidad/index.html',
  '/mty': '/mty/index.html',
  '/expo-halloween-2023': '/expo-halloween-2023/index.html',
  '/nosotros': '/nosotros/index.html',
  '/us': '/nosotros/index.html',
  '/artistas': '/artistas/directorio/index.html',
  '/mty/arte-urbano': '/mty/arte-urbano/index.html',
  '/en/mty/arte-urbano': '/en/mty/arte-urbano/index.html',
  '/ripple': '/ripple/index.html',
  '/ripple/mty': '/ripple/mty/index.html'
};

// Rutas que cambiaron de nombre: 301 a la nueva conservando el resto de la ruta y la consulta (los enlaces ya compartidos siguen funcionando).
var RENAMED = {
  '/mty_vs_art': '/ripple/mty'
};

var LEGACY = {
  '/cities': '/',
  '/connect': '/',
  '/contact': '/',
  '/experiences': '/',
  '/services': '/',
  '/faq': '/#faq',
  '/privacynotice': '/privacidad',
  '/privacy': '/privacidad'
};

function redirect(location) {
  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: {
      location: { value: location },
      'cache-control': { value: 'public, max-age=3600' }
    }
  };
}

function toQuery(q) {
  var parts = [];
  for (var k in q) {
    var item = q[k];
    if (item.multiValue) {
      for (var i = 0; i < item.multiValue.length; i++) {
        var m = item.multiValue[i].value;
        parts.push(m === '' ? k : k + '=' + m);
      }
    } else {
      parts.push(item.value === '' ? k : k + '=' + item.value);
    }
  }
  return parts.length ? '?' + parts.join('&') : '';
}

// --- store:inicio
// store.cucoarts.com (Shopify) → tienda propia. Solo actúa si ese nombre apunta a esta distribución; los handles de
// obra son los mismos en las dos tiendas. La consulta (utm, gclid) va antes del #.
var STORE_PAGES = {
  '/policies/shipping-policy': '/tienda/envios.html',
  '/policies/refund-policy': '/tienda/devoluciones.html',
  '/policies/terms-of-service': '/tienda/condiciones.html',
  '/policies/privacy-policy': '/tienda/privacidad.html',
  '/policies/contact-information': '/tienda/contacto.html',
  '/pages/data-sharing-opt-out': '/tienda/privacidad.html',
  '/pages/contact': '/tienda/contacto.html',
  '/pages/about-us': '/tienda/nosotros.html',
  '/sitemap.xml': '/tienda/obra/sitemap.xml',
  '/robots.txt': '/robots.txt'
};
// colecciones que son de un artista (frontpage, all, merch y las demás van a la portada de la tienda)
var STORE_ARTISTS = /^\/collections\/(ana-ahedo|chema-chapa|correoppola|dario-diario|eliezer-blanco|frida-balderas|greometria|lindara|mina-martins|mizael-valero|porras-visual|romualdo-castaneda|salvador-lopez|tankez77|jmr)$/;
// ropa (merch): no existe en la tienda nueva, así que no tiene página de obra
var STORE_MERCH = /^(camisa-de-artista-cuco-arts|camisa-art-lover-cuco-arts|cuco-arts-(for-art-lovers|sketch-freak)-graphic-tee-black-euro-cotton-shirt|(maripeces|mujer-cactus)-wearable-art-t-shirt-size-s)$/;

function storeRedirect(uri, query) {
  var key = uri.replace(/\/+$/, '').toLowerCase().replace(/^\/(en|es)(-[a-z]{2})?(?=\/|$)/, '');
  var path = '/tienda/index.html';
  var hash = '';
  var en = /^\/en(-[a-z]{2})?(\/|$)/i.test(uri) ? '/en' : ''; // tienda en inglés
  var p = key.match(/^(?:\/collections\/[^/]+)?\/products\/([^\/.]+)$/);
  var a = key.match(STORE_ARTISTS);
  if (p) {
    if (!STORE_MERCH.test(p[1])) { path = '/tienda/obra/' + p[1] + '.html'; }
  } else if (a) {
    hash = '#/artista/' + (a[1] === 'jmr' ? 'jhoseph-mata' : a[1]); // jmr = Jhoseph Mata
  } else if (Object.prototype.hasOwnProperty.call(STORE_PAGES, key)) {
    path = STORE_PAGES[key];
  } else if (/^(\/\d+)?\/(account|orders|checkouts)(\/|$)/.test(key)) {
    path = '/tienda/contacto.html'; // enlaces de pedidos en correos viejos de Shopify
  } else if (key === '/cart') {
    hash = '#/carrito';
  }
  return redirect(APEX + (path.indexOf('/tienda/') === 0 && path.slice(-4) !== '.xml' ? en : '') + path + query + hash);
}

// --- store:fin

function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var host = request.headers.host ? request.headers.host.value.toLowerCase() : '';
  var query = toQuery(request.querystring);

  // --- store:inicio
  if (host === 'store.cucoarts.com') {
    return storeRedirect(uri, query);
  }
  // --- store:fin

  // 1. www → dominio principal
  if (host.indexOf('www.') === 0) {
    return redirect(APEX + uri + query);
  }

  // forma normalizada: minúsculas y sin barra final
  var base = uri.length > 1 ? uri.replace(/\/+$/, '') : uri;
  var key = base.toLowerCase();

  // 2a. rutas renombradas (también sus archivos: /mty_vs_art/img/…)
  for (var old in RENAMED) {
    if (Object.prototype.hasOwnProperty.call(RENAMED, old) && (key === old || key.indexOf(old + '/') === 0)) {
      return redirect(APEX + RENAMED[old] + base.slice(old.length) + query);
    }
  }

  // 2. páginas retiradas
  if (Object.prototype.hasOwnProperty.call(LEGACY, key)) {
    return redirect(APEX + LEGACY[key]);
  }

  // tienda propia: la web usa rutas relativas, así que /tienda se manda a su archivo
  if (key === '/tienda' || key === '/en/tienda') {
    return redirect(APEX + key + '/index.html' + query);
  }

  // archivos con extensión (assets, imágenes, sitemap, robots, 404.html…): sin cambios
  var last = base.split('/').pop();
  if (last.indexOf('.') !== -1) {
    return request;
  }

  // 3. rutas del sitio
  if (Object.prototype.hasOwnProperty.call(KNOWN, key)) {
    if (uri !== key) {
      return redirect(APEX + key + query);
    }
    // arte urbano: ?og=1..6 sirve la misma página con otra imagen de vista previa (para que cada enlace compartido varíe)
    if ((key === '/mty/arte-urbano' || key === '/en/mty/arte-urbano') && request.querystring.og && /^[1-6]$/.test(request.querystring.og.value)) {
      request.uri = key + '/og-' + request.querystring.og.value + '.html';
      return request;
    }
    request.uri = KNOWN[key];
    return request;
  }

  // certificados de autenticidad: /certificado/CA-2026-001 sirve la página única, que lee el número de la dirección
  if (/^\/certificado\/ca-\d{4}-\d{3}$/.test(key)) {
    request.uri = '/certificado/index.html';
    return request;
  }

  // perfiles de artistas: /artistas/<nombre> sirve la página estática de ese artista (/artistas/<nombre>/index.html);
  // un nombre que no existe llega a S3 sin archivo y CloudFront responde con /404.html y estado 404 real
  var am = key.match(/^\/artistas\/([a-z0-9-]+)$/);
  if (am && am[1] !== 'datos' && am[1] !== 'img' && am[1] !== 'sitio' && am[1] !== 'og' && am[1] !== 'directorio') {
    request.uri = '/artistas/' + am[1] + '/index.html';
    return request;
  }

  // /rob es un archivo sin extensión en el bucket: solo se normaliza la forma
  if (key === '/rob') {
    if (uri !== '/rob') {
      return redirect(APEX + '/rob' + query);
    }
    return request;
  }

  // 4. raíz y cualquier otra dirección: pasa; si no existe en S3, CloudFront entrega /404.html con estado 404
  return request;
}

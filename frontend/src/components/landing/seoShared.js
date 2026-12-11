/* Datos de SEO compartidos por la página (React, vía seo.ts) y por el prerender (Node, scripts/prerender.js).
   Una sola fuente para títulos, descripciones, rutas por idioma y datos estructurados JSON-LD. Archivo CommonJS a propósito. */
const { FAQ } = require('./faqData');

const SITE = 'https://cucoarts.com';
const STORE = 'https://store.cucoarts.com';
const SOCIAL = ['https://www.instagram.com/cucoarts/', 'https://www.youtube.com/@cucoarts', STORE];

const ORG = {
  '@type': 'Organization',
  '@id': SITE + '/#org',
  name: 'CUCO ARTS',
  url: SITE,
  logo: SITE + '/logo512.png',
  email: 'hello@cucoarts.com',
  description: 'Plataforma de descubrimiento artístico y cultural de Monterrey: tienda en línea de obra original de artistas locales.',
  areaServed: 'Monterrey, Nuevo León, México',
  sameAs: SOCIAL,
};

/* path por idioma: el español vive en la raíz y el inglés bajo /en */
const PAGES = {
  home: {
    paths: { es: '/', en: '/en' },
    image: '/og-cucoarts.png',
    es: {
      title: 'CUCO ARTS · Lo que Monterrey guarda en sus artistas',
      description: 'Perfiles de artistas, agenda de arte por zonas, murales y arte por encargo de Monterrey. Tienda de obra original con envíos a todo México y al mundo.',
      ogDescription: 'Conoce las historias, los barrios y el oficio de los artistas de Monterrey, y llévate obra original.',
      imageAlt: 'CUCO ARTS: descubre el Monterrey que existe más allá de los mapas',
    },
    en: {
      title: 'CUCO ARTS · What Monterrey keeps in its artists',
      description: 'Artist profiles, an art agenda by cultural zone, murals and custom art from Monterrey. Online store of original work with shipping across Mexico and worldwide.',
      ogDescription: 'Meet the stories, neighborhoods and craft of Monterrey\'s artists, and take original work home.',
      imageAlt: 'CUCO ARTS: discover the Monterrey that exists beyond the maps',
    },
    noscript: {
      es: '<h1>Lo que Monterrey guarda en sus artistas.</h1><p>CUCO ARTS: perfiles de artistas, agenda de arte por zonas culturales, murales, arte por encargo y tienda en línea de obra original de Monterrey, con envíos a todo México y al mundo. Para ver este sitio activa JavaScript.</p><ul><li><a href="' + STORE + '">Tienda en línea</a></li><li><a href="' + SITE + '/husky">Expo CUCO ARTS × HUSKY en Santiago, N.L.</a></li><li><a href="' + SITE + '/artistas">Artistas de Monterrey</a></li><li><a href="' + SITE + '/mty">Agenda de artes visuales de Monterrey por zona cultural</a></li><li><a href="' + SITE + '/en">English version</a></li></ul>',
      en: '<h1>What Monterrey keeps in its artists.</h1><p>CUCO ARTS: artist profiles, an art agenda by cultural zone, murals, custom art and an online store of original work from Monterrey, with shipping across Mexico and worldwide. Please enable JavaScript to view this site.</p><ul><li><a href="' + STORE + '">Online store</a></li><li><a href="' + SITE + '/en/husky">CUCO ARTS × HUSKY exhibition in Santiago, N.L.</a></li><li><a href="' + SITE + '/artistas">Artists from Monterrey</a></li><li><a href="' + SITE + '/mty">Monterrey visual arts agenda by cultural zone</a></li><li><a href="' + SITE + '/">Versión en español</a></li></ul>',
    },
  },
  husky: {
    paths: { es: '/husky', en: '/en/husky' },
    image: '/og-husky.jpg',
    es: {
      title: 'CUCO ARTS × HUSKY · Expo de arte local en Santiago, N.L. (jun–nov 2026)',
      description: 'Expo concluida (25 jun–30 nov 2026) en HUSKY Coffee Shop, Santiago: revive el recorrido, conoce a los artistas, lleva obra original a casa y descubre el photowalk y el documental en preparación.',
      ogDescription: 'Expo concluida en HUSKY Coffee Shop. Revive el recorrido y lleva obra original a casa.',
      imageAlt: 'Exposición CUCO ARTS × HUSKY Coffee Shop en Santiago, Nuevo León',
    },
    en: {
      title: 'CUCO ARTS × HUSKY · Local art exhibition in Santiago, N.L. (Jun–Nov 2026)',
      description: 'Exhibition ended (Jun 25–Nov 30, 2026) at HUSKY Coffee Shop, Santiago: relive the walkthrough, meet the artists, take original art home, and discover the photowalk and the documentary in the making.',
      ogDescription: 'Exhibition ended at HUSKY Coffee Shop. Relive the walkthrough and take original art home.',
      imageAlt: 'CUCO ARTS × HUSKY Coffee Shop exhibition in Santiago, Nuevo León',
    },
    noscript: {
      es: '<h1>La ciudad más allá de los estadios · CUCO ARTS × HUSKY</h1><p>Exposición temporal de arte local que se montó en HUSKY Coffee Shop, Morelos 302, Santiago, N.L., del 25 de junio al 30 de noviembre de 2026: artistas de Monterrey, obra a la venta, photowalk con fotógrafos locales y documental. Para ver esta página activa JavaScript.</p><ul><li><a href="' + STORE + '">Tienda en línea</a></li><li><a href="' + SITE + '/">CUCO ARTS</a></li><li><a href="' + SITE + '/en/husky">English version</a></li></ul>',
      en: '<h1>The city beyond the stadiums · CUCO ARTS × HUSKY</h1><p>A temporary local art exhibition staged at HUSKY Coffee Shop, Morelos 302, Santiago, N.L., from June 25 to November 30, 2026: Monterrey artists, original art for sale, a photowalk with local photographers, and a documentary. Please enable JavaScript to view this page.</p><ul><li><a href="' + STORE + '">Online store</a></li><li><a href="' + SITE + '/en">CUCO ARTS</a></li><li><a href="' + SITE + '/husky">Versión en español</a></li></ul>',
    },
  },
  murales: {
    paths: { es: '/murales', en: '/en/murals' },
    image: '/og-murales.png',
    es: {
      title: 'Crea tu mural en Monterrey · CUCO ARTS',
      description: 'Cuéntanos tu idea en unos pasos y te conectamos con artistas locales para tu mural. Nosotros administramos boceto, tiempos, materiales y entrega.',
      ogDescription: 'Cuéntanos tu idea y te conectamos con el artista local ideal para tu mural.',
      imageAlt: 'CUCO ARTS: crea tu mural con artistas locales de Monterrey',
    },
    en: {
      title: 'Create your mural in Monterrey · CUCO ARTS',
      description: 'Tell us your idea in a few steps and we connect you with local artists for your mural. We manage the sketch, timing, materials and delivery.',
      ogDescription: 'Tell us your idea and we connect you with the right local artist for your mural.',
      imageAlt: 'CUCO ARTS: create your mural with local artists from Monterrey',
    },
    noscript: {
      es: '<h1>Crea tu mural · CUCO ARTS</h1><p>Cuéntanos tu idea y te conectamos con artistas locales de Monterrey para tu mural; nosotros administramos boceto, tiempos, materiales y entrega. Para usar el asistente activa JavaScript o escríbenos a hello@cucoarts.com.</p><ul><li><a href="' + SITE + '/">CUCO ARTS</a></li><li><a href="' + STORE + '">Tienda en línea</a></li><li><a href="' + SITE + '/en/murals">English version</a></li></ul>',
      en: '<h1>Create your mural · CUCO ARTS</h1><p>Tell us your idea and we connect you with local artists from Monterrey for your mural; we manage the sketch, timing, materials and delivery. To use the assistant please enable JavaScript or write to hello@cucoarts.com.</p><ul><li><a href="' + SITE + '/en">CUCO ARTS</a></li><li><a href="' + STORE + '">Online store</a></li><li><a href="' + SITE + '/murales">Versión en español</a></li></ul>',
    },
  },
  arte: {
    paths: { es: '/arte-por-encargo', en: '/en/custom-art' },
    image: '/og-arte-por-encargo.png',
    es: {
      title: 'Arte por encargo en Monterrey · CUCO ARTS',
      description: 'Encarga una pintura, dibujo o ilustración a artistas de Monterrey. Cuéntanos tu idea y te conectamos con el artista ideal; nosotros administramos el proyecto hasta la entrega.',
      ogDescription: 'Tu obra, a tu manera: pintura, dibujo e ilustración por encargo con artistas de Monterrey.',
      imageAlt: 'CUCO ARTS: arte por encargo con artistas locales de Monterrey',
    },
    en: {
      title: 'Custom artwork in Monterrey · CUCO ARTS',
      description: 'Commission a painting, drawing or illustration from artists in Monterrey. Tell us your idea and we connect you with the right artist; we manage the project through delivery.',
      ogDescription: 'Art, made for you: custom paintings, drawings and illustrations by Monterrey artists.',
      imageAlt: 'CUCO ARTS: custom artwork by local artists from Monterrey',
    },
    noscript: {
      es: '<h1>Arte por encargo · CUCO ARTS</h1><p>Encarga una pintura, dibujo o ilustración a artistas de Monterrey: cuéntanos tu idea y te conectamos con el artista ideal; nosotros administramos el proyecto hasta la entrega. Para usar el asistente activa JavaScript o escríbenos a hello@cucoarts.com.</p><ul><li><a href="' + SITE + '/">CUCO ARTS</a></li><li><a href="' + STORE + '">Tienda en línea</a></li><li><a href="' + SITE + '/en/custom-art">English version</a></li></ul>',
      en: '<h1>Custom artwork · CUCO ARTS</h1><p>Commission a painting, drawing or illustration from artists in Monterrey: tell us your idea and we connect you with the right artist; we manage the project through delivery. To use the assistant please enable JavaScript or write to hello@cucoarts.com.</p><ul><li><a href="' + SITE + '/en">CUCO ARTS</a></li><li><a href="' + STORE + '">Online store</a></li><li><a href="' + SITE + '/arte-por-encargo">Versión en español</a></li></ul>',
    },
  },
  descubre: {
    paths: { es: '/descubre-monterrey', en: '/en/discover-monterrey' },
    image: '/og-cucoarts.png',
    es: {
      title: 'Arte en Monterrey: tienda, artistas, murales y expos · CUCO ARTS',
      description: 'Descubre el arte de Monterrey: compra arte original en venta, conoce a los artistas, recorre los murales de la ciudad y visita las exposiciones.',
      ogDescription: 'Tienda de arte, artistas, murales y exposiciones de Monterrey en un solo lugar.',
      imageAlt: 'CUCO ARTS: descubre el arte de Monterrey',
    },
    en: {
      title: 'Art in Monterrey: store, artists, murals and exhibitions · CUCO ARTS',
      description: 'Discover the art of Monterrey: buy original art for sale, meet the artists, explore the city’s murals, and visit the exhibitions.',
      ogDescription: 'Art store, artists, murals, and exhibitions from Monterrey in one place.',
      imageAlt: 'CUCO ARTS: discover the art of Monterrey',
    },
    noscript: {
      es: '<h1>Descubre el arte de Monterrey · CUCO ARTS</h1><p>Galería de arte en línea de Monterrey: tienda de arte original, perfiles de artistas, murales de la ciudad y agenda de exposiciones. Para ver esta página activa JavaScript.</p><ul><li><a href="' + STORE + '">Tienda de arte</a></li><li><a href="' + SITE + '/artistas">Artistas</a></li><li><a href="' + SITE + '/mty/arte-urbano">Arte urbano: murales</a></li><li><a href="' + SITE + '/mty">Exposiciones y eventos</a></li><li><a href="' + SITE + '/en/discover-monterrey">English version</a></li></ul>',
      en: '<h1>Discover the art of Monterrey · CUCO ARTS</h1><p>Online art gallery from Monterrey: original art store, artist profiles, the city’s murals, and an exhibitions agenda. Please enable JavaScript to view this page.</p><ul><li><a href="' + STORE + '">Art store</a></li><li><a href="' + SITE + '/artistas">Artists</a></li><li><a href="' + SITE + '/en/mty/arte-urbano">Street art: murals</a></li><li><a href="' + SITE + '/mty">Exhibitions and events</a></li><li><a href="' + SITE + '/descubre-monterrey">Versión en español</a></li></ul>',
    },
  },
  privacy: {
    paths: { es: '/privacidad', en: '/privacidad' },
    image: '/og-cucoarts.png',
    es: { title: 'Aviso de privacidad · CUCO ARTS', description: 'Aviso de privacidad de CUCO ARTS: qué datos recabamos, para qué los usamos y cómo ejercer tus derechos.', imageAlt: 'CUCO ARTS' },
    en: { title: 'Aviso de privacidad · CUCO ARTS', description: 'Aviso de privacidad de CUCO ARTS: qué datos recabamos, para qué los usamos y cómo ejercer tus derechos.', imageAlt: 'CUCO ARTS' },
    noscript: {
      es: '<h1>Aviso de privacidad · CUCO ARTS</h1><p>Para ver este aviso activa JavaScript. Para cualquier tema de privacidad escribe a hello@cucoarts.com.</p>',
      en: '<h1>Aviso de privacidad · CUCO ARTS</h1><p>Para ver este aviso activa JavaScript. Para cualquier tema de privacidad escribe a hello@cucoarts.com.</p>',
    },
    indexable: true,
    single: true,
  },
  notfound: {
    paths: { es: '/404', en: '/404' },
    image: '/og-cucoarts.png',
    es: { title: 'Página no encontrada · CUCO ARTS', description: 'La página que buscas no existe. Visita la portada de CUCO ARTS o nuestra tienda en línea.', imageAlt: 'CUCO ARTS' },
    en: { title: 'Page not found · CUCO ARTS', description: 'The page you are looking for does not exist. Visit the CUCO ARTS home page or our online store.', imageAlt: 'CUCO ARTS' },
    noscript: {
      es: '<h1>Página no encontrada</h1><p>La página que buscas no existe.</p><ul><li><a href="' + SITE + '/">Ir a la portada de CUCO ARTS</a></li><li><a href="' + STORE + '">Tienda en línea</a></li></ul>',
      en: '<h1>Page not found</h1><p>The page you are looking for does not exist.</p><ul><li><a href="' + SITE + '/en">Go to the CUCO ARTS home page</a></li><li><a href="' + STORE + '">Online store</a></li></ul>',
    },
    noindex: true,
    single: true,
  },
};

const url = (path) => SITE + path;

/** Datos estructurados (JSON-LD, ya con @context) de cada página e idioma. */
function ld(page, lang) {
  const P = PAGES[page];
  const here = url(P.paths[lang]);
  const inLanguage = lang === 'en' ? 'en' : 'es-MX';
  if (page === 'home') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        ORG,
        { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE, name: 'CUCO ARTS', inLanguage: ['es-MX', 'en'], publisher: { '@id': SITE + '/#org' } },
        { '@type': 'WebPage', '@id': here + '#page', url: here, name: P[lang].title, description: P[lang].description, inLanguage, isPartOf: { '@id': SITE + '/#site' } },
        {
          '@type': 'FAQPage',
          '@id': here + '#faq',
          inLanguage,
          mainEntity: FAQ[lang].items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
        },
      ],
    };
  }
  if (page === 'husky') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        ORG,
        {
          '@type': 'ExhibitionEvent',
          '@id': url('/husky') + '#expo',
          name: 'The City Beyond the Stadiums · CUCO ARTS × HUSKY',
          description: P[lang].description,
          url: here,
          image: [url(P.image)],
          startDate: '2026-06-25',
          endDate: '2026-11-30',
          eventStatus: 'https://schema.org/EventScheduled',
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          isAccessibleForFree: true,
          inLanguage,
          location: {
            '@type': 'Place',
            name: 'HUSKY Coffee Shop',
            sameAs: 'https://www.instagram.com/huskycoffeeshop/',
            address: { '@type': 'PostalAddress', streetAddress: 'Morelos 302', addressLocality: 'Santiago', addressRegion: 'Nuevo León', postalCode: '67310', addressCountry: 'MX' },
          },
          organizer: { '@id': SITE + '/#org' },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'CUCO ARTS', item: url(PAGES.home.paths[lang]) },
            { '@type': 'ListItem', position: 2, name: 'HUSKY', item: here },
          ],
        },
      ],
    };
  }
  if (page === 'murales') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        ORG,
        { '@type': 'WebPage', '@id': here + '#page', url: here, name: P[lang].title, description: P[lang].description, inLanguage, isPartOf: { '@id': SITE + '/#site' } },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'CUCO ARTS', item: url(PAGES.home.paths[lang]) },
            { '@type': 'ListItem', position: 2, name: lang === 'en' ? 'Create your mural' : 'Crea tu mural', item: here },
          ],
        },
      ],
    };
  }
  if (page === 'descubre') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        ORG,
        { '@type': 'CollectionPage', '@id': here + '#page', url: here, name: P[lang].title, description: P[lang].description, inLanguage, isPartOf: { '@id': SITE + '/#site' } },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'CUCO ARTS', item: url(PAGES.home.paths[lang]) },
            { '@type': 'ListItem', position: 2, name: lang === 'en' ? 'Discover Monterrey' : 'Descubre Monterrey', item: here },
          ],
        },
      ],
    };
  }
  if (page === 'arte') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        ORG,
        { '@type': 'WebPage', '@id': here + '#page', url: here, name: P[lang].title, description: P[lang].description, inLanguage, isPartOf: { '@id': SITE + '/#site' } },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'CUCO ARTS', item: url(PAGES.home.paths[lang]) },
            { '@type': 'ListItem', position: 2, name: lang === 'en' ? 'Custom artwork' : 'Arte por encargo', item: here },
          ],
        },
      ],
    };
  }
  return { '@context': 'https://schema.org', '@graph': [ORG] };
}

module.exports = { SITE, STORE, ORG, PAGES, FAQ, url, ld };

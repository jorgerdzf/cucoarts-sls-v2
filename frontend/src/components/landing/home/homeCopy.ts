import { Lang } from '../copy';

/* Textos de la portada rediseñada (ES y EN con las mismas llaves; el tipo sale del español).
   Reglas: título de tarjeta ≤ 5 palabras, línea ≤ 14, botón ≤ 3. Sin cifras en titulares. */
const es = {
  hero: {
    kicker: 'Monterrey se descubre por su arte',
    title: 'Lo que Monterrey guarda en sus artistas.',
    lede: 'Sus historias, sus barrios, su oficio. Conoce a quien crea y llévate obra original.',
    actionsLabel: 'Empieza aquí',
    artists: 'Ver artistas',
    store: 'Comprar obra',
    today: 'Qué pasa hoy',
    commission: 'Encargar',
  },
  artists: {
    label: 'Artistas',
    title: 'Conoce a los artistas',
    line: 'Su historia, su obra y dónde verlos o comprarlos.',
    cta: 'Ver perfiles',
    all: 'Ver todos',
    allLine: 'los perfiles',
    see: 'ver',
    region: 'Artistas de Monterrey',
    prev: 'Artistas anteriores',
    next: 'Más artistas',
    portrait: 'Retrato de',
  },
  pillars: {
    label: 'Qué encuentras',
    title: 'Por dónde empezar',
    artists: { t: 'Conoce a los artistas', p: 'Su historia, su obra y dónde verlos o comprarlos.', c: 'Ver perfiles' },
    agenda: { t: 'Qué pasa en Monterrey', p: 'Exposiciones y eventos de arte, por zonas culturales.', c: 'Ver agenda' },
    store: { t: 'Obra original, lista para ti', p: 'Arte de artistas locales, con envío a todo el mundo.', c: 'Ir a la tienda' },
    commission: { t: 'Murales y obra por encargo', p: 'Cuéntanos tu idea y te conectamos con el artista indicado.', c: 'Encargar obra', c2: 'Ver murales' },
    ripple: { t: 'RIPPLE, el juego del arte', p: 'Visita, comparte y suma puntos para ti y para Monterrey.', c: 'Jugar' },
    cert: { t: 'Certificados', p: 'Piezas con registro de autenticidad.', c: 'Ver ejemplo' },
    more: 'Y también',
  },
  zones: {
    label: 'Zonas culturales',
    title: 'Monterrey por zonas',
    line: 'Elige una zona y recorre su arte.',
    cta: 'Ver el mapa',
    list: { norte: '🧭 Norte', sur: '🌵 Sur', oriente: '⛰️ Oriente', centro: '🏛️ Centro', poniente: '🌄 Poniente' } as Record<string, string>,
  },
  husky: {
    label: 'Concluida',
    title: 'Expo en HUSKY',
    line: 'Concluyó el 30 de noviembre. El documental llega en 2027.',
    cta: 'Ver recorrido',
    alt: 'Exposición de arte local de CUCO ARTS en HUSKY Coffee Shop, Santiago, Nuevo León',
  },
  about: { summary: 'Sobre CUCO ARTS' },
  imgs: { store: 'Obra original de un artista de Monterrey', agenda: 'Fotografía de una zona cultural de Monterrey', commission: 'Mural pintado por artistas locales en Monterrey' },
};

type HomeCopy = typeof es;

const en: HomeCopy = {
  hero: {
    kicker: 'Monterrey, discovered through its art',
    title: 'What Monterrey keeps in its artists.',
    lede: 'Their stories, their neighborhoods, their craft. Meet who makes it and take original work home.',
    actionsLabel: 'Start here',
    artists: 'See artists',
    store: 'Buy art',
    today: "What's on today",
    commission: 'Commission',
  },
  artists: {
    label: 'Artists',
    title: 'Meet the artists',
    line: 'Their story, their work, and where to see or buy it.',
    cta: 'See profiles',
    all: 'See all',
    allLine: 'the profiles',
    see: 'view',
    region: 'Artists from Monterrey',
    prev: 'Previous artists',
    next: 'More artists',
    portrait: 'Portrait of',
  },
  pillars: {
    label: 'What you will find',
    title: 'Where to start',
    artists: { t: 'Meet the artists', p: 'Their story, their work, and where to see or buy it.', c: 'See profiles' },
    agenda: { t: "What's on in Monterrey", p: 'Art exhibitions and events, by cultural zone.', c: 'See agenda' },
    store: { t: 'Original art, ready for you', p: 'Work by local artists, shipped worldwide.', c: 'Go to the store' },
    commission: { t: 'Murals and custom art', p: 'Tell us your idea and we match you with the right artist.', c: 'Commission art', c2: 'See murals' },
    ripple: { t: 'RIPPLE, the art game', p: 'Visit, share and earn points for you and for Monterrey.', c: 'Play' },
    cert: { t: 'Certificates', p: 'Pieces with a record of authenticity.', c: 'See example' },
    more: 'And also',
  },
  zones: {
    label: 'Cultural zones',
    title: 'Monterrey by zone',
    line: 'Pick a zone and explore its art.',
    cta: 'See the map',
    list: { norte: '🧭 North', sur: '🌵 South', oriente: '⛰️ East', centro: '🏛️ Downtown', poniente: '🌄 West' } as Record<string, string>,
  },
  husky: {
    label: 'Ended',
    title: 'HUSKY expo',
    line: 'It ended on November 30. The documentary arrives in 2027.',
    cta: 'See the tour',
    alt: 'CUCO ARTS local art exhibition at HUSKY Coffee Shop, Santiago, Nuevo León',
  },
  about: { summary: 'About CUCO ARTS' },
  imgs: { store: 'Original artwork by an artist from Monterrey', agenda: 'Photograph of a cultural zone of Monterrey', commission: 'Mural painted by local artists in Monterrey' },
};

export const HOME: Record<Lang, HomeCopy> = { es, en };
export type { HomeCopy };

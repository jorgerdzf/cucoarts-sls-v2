/* Idioma de los perfiles, igual que la tienda: lo fija la página (/artistas = español, /en/artistas = inglés), la
   elección se guarda en cucoarts-lang y el texto en español es la llave. Técnicas y medidas de las obras salen del
   diccionario de la tienda (/tienda/en.js, que cargan las páginas en inglés). Lo que falte se ve en español.
   Las semblanzas en inglés son datos/en/*.json (las genera scripts/perfiles.js). */
(function () {
  'use strict';
  const en = document.documentElement.lang.slice(0, 2) === 'en';
  const UI = {
    'Ver más ({n})': 'Show more ({n})', 'Ver menos': 'Show less',
    'Galería abierta a clientes': 'Gallery open to clients', 'Da clases': 'Teaches classes', '{n} disponibles': '{n} available', '1 disponible': '1 available', 'Clases': 'Classes', 'Videos': 'Videos', 'Con certificado': 'Certified', 'Perfil': 'Profile', 'Mural en la calle': 'Street mural', 'Expuso en HUSKY Coffee Shop, Santiago, N.L.': 'Exhibited at HUSKY Coffee Shop, Santiago, N.L.', 'Podcast Resis77e · {e}': 'Resis77e podcast · {e}',
    'Pintura': 'Painting', 'Acuarela': 'Watercolor', 'Serigrafía': 'Screen print', 'Escultura': 'Sculpture', 'Grabado': 'Printmaking', 'Arte urbano': 'Street art', 'Técnica mixta': 'Mixed media', 'Dibujo': 'Drawing', 'Ropa de artista': 'Artist clothing', 'Obra en papel': 'Works on paper', 'Arte-objeto': 'Art object',
    'Modo noche': 'Night mode', 'Modo día': 'Day mode', 'Por validar': 'To be confirmed', 'Según el artista': 'According to the artist',
    'No encontramos este perfil.': 'We couldn’t find this profile.', '{n} · Artista · CUCO ARTS': '{n} · Artist · CUCO ARTS',
    'Artista': 'Artist', 'Zona {n}': '{n} zone', 'Ver obra en venta': 'See works for sale', 'Ver toda su colección': 'See the whole collection', 'Hablemos de tu proyecto': 'Let’s talk about your project',
    'Taller y galería': 'Studio and gallery', 'Desde {n}': 'Since {n}', 'Técnicas': 'Techniques', ' y ': ' and ', 'Obra en tienda': 'In the store', 'Desde {p}': 'From {p}',
    'Retrato de {n} frente a una de sus pinturas': 'Portrait of {n} in front of one of their paintings', '{n} años': '{n} years', 'de obra constante': 'of steady work', 'Foto: CUCO ARTS': 'Photo: CUCO ARTS',
    'Conócelo': 'Meet the artist', 'Reproducir: {t}': 'Play: {t}', 'Medalla de la Presea al Mérito Ciudadano, edición 2019': 'Medal of the Presea al Mérito Ciudadano, 2019 edition', 'Eliezer Blanco con la medalla y la placa de reconocimiento': 'Eliezer Blanco with the medal and the recognition plaque',
    'Reconocimiento': 'Recognition', 'Su historia': 'Their story', 'Del cajón de gises a dieciocho años de taller': 'From a box of chalks to eighteen years of studio', 'Fuente:': 'Source:',
    'Obra original · {n} disponibles': 'Original work · {n} available', 'Llévate una pieza': 'Take a piece home',
    'Cada obra es única y se compra en la tienda de CUCO ARTS. Toca una pieza para verla de cerca.': 'Each work is unique and is bought at the CUCO ARTS store. Tap a piece to see it up close.',
    'Ver toda la colección en la tienda': 'See the whole collection in the store', 'Filtrar obra': 'Filter works', 'Todo': 'All', 'Ordenar': 'Sort', 'Mayor precio': 'Highest price', 'Menor precio': 'Lowest price', 'Disponibles primero': 'Available first',
    'En video': 'On video', 'Ver el reel en Instagram: {t}': 'Watch the reel on Instagram: {t}', 'Reel': 'Reel', 'Pie original del reel': 'Original reel caption', 'Ver el reel en Instagram': 'Watch the reel on Instagram', 'Ver la pieza en la tienda': 'See the piece in the store',
    'Encargos entregados': 'Delivered commissions', 'Colección privada': 'Private collection', 'Obra de Dolores Villareal': 'Work by Dolores Villareal', 'en la tienda': 'in the store', 'Ver la obra': 'View the work',
    'Archivo · 2015–2018': 'Archive · 2015–2018', 'Antes de la tienda': 'Before the store', 'Ver {t}': 'View {t}',
    'Obra por encargo': 'Commissioned work', 'Hecho a tu medida': 'Made for you', 'Cuéntanos tu idea': 'Tell us your idea',
    'CUCO ARTS recibe tu solicitud, te responde y te conecta con {n}.': 'CUCO ARTS receives your request, replies and connects you with {n}.',
    '¿Qué te imaginas?': 'What do you have in mind?', 'Tu idea': 'Your idea', 'Para quién es, dónde va, qué quieres que cuente…': 'Who it is for, where it goes, what you want it to tell…',
    'Medida aproximada': 'Approximate size', 'Ej. 80 × 100 cm': 'E.g. 80 × 100 cm', '¿Para cuándo?': 'By when?', 'Ej. diciembre': 'E.g. December', 'Presupuesto aproximado': 'Approximate budget',
    'Prefiero que me recomienden': 'I’d like a recommendation', 'Menos de $10,000': 'Under $10,000 MXN', '$10,000 – $25,000': '$10,000 – $25,000 MXN', '$25,000 – $50,000': '$25,000 – $50,000 MXN', 'Más de $50,000': 'Over $50,000 MXN',
    'Tu nombre *': 'Your name *', 'Enviar solicitud': 'Send request',
    'En la ciudad': 'In the city', 'Eventos': 'Events', 'Su obra, en Monterrey': 'Their work, in Monterrey', 'Proyectos públicos, colaboraciones y exposiciones.': 'Public projects, collaborations and exhibitions.',
    'Taller y exposiciones': 'Studio and exhibitions', 'Cinco lenguajes, un mismo color': 'Five languages, one color', 'Roberto y {n} en el taller, frente a una pintura y la cámara de la entrevista': 'Roberto and {n} in the studio, in front of a painting and the interview camera',
    'Tel.': 'Phone', 'Cómo llegar ↗': 'Get directions ↗', 'Hola, quiero informes de las clases en Arte AHEDO con {n}.': 'Hi, I’d like information about the classes at Arte AHEDO with {n}.', 'Pedir informes de clases': 'Ask about classes',
    'Ver la obra completa: {t}': 'View the full work: {t}', 'Ver la pieza completa: {t}': 'View the full piece: {t}', 'zoom': 'zoom',
    'Trayectoria': 'Career', 'Formación y recorrido': 'Training and path', 'Formación': 'Training', 'Exposiciones': 'Exhibitions', 'Premios y reconocimientos': 'Awards and recognition', 'Proyectos y comisiones': 'Projects and commissions', 'Colecciones': 'Collections', 'Prensa y publicaciones': 'Press and publications', 'Ver': 'View',
    'Preguntas frecuentes': 'Frequently asked questions', 'Antes de decidir': 'Before you decide', 'Próximamente': 'Coming soon',
    'Plataforma de arte y cultura de Monterrey. Perfil preparado por CUCO ARTS.': 'Monterrey art and culture platform. Profile prepared by CUCO ARTS.',
    'Su colección en la tienda': 'Their collection in the store', 'Tienda': 'Store', 'Instagram del artista': 'Artist’s Instagram', 'Aviso de privacidad': 'Privacy notice (Spanish)',
    'Disponible': 'Available', 'Vendida': 'Sold', 'Apartada': 'On hold', 'Sobre pedido': 'Made to order',
    'Ver más obras ({n})': 'See more works ({n})', 'No hay obras en esta técnica por ahora.': 'No works in this technique for now.',
    'Hola, me interesa la obra «{t}» de {n} ({p}). ¿Me ayudan?': 'Hi, I’m interested in the work “{t}” by {n} ({p}). Can you help me?',
    'Foto {n}': 'Photo {n}', 'Cerrar': 'Close', 'Comprar en la tienda': 'Buy in the store', 'Pedir algo parecido': 'Ask for something similar', 'Preguntar por esta obra': 'Ask about this work',
    'Obra original hecha por {n}. Se puede enmarcar bajo pedido.': 'Original work by {n}. Framing available on request.',
    'Hola, me interesa algo parecido a «{t}» ({a}) de {n}. ¿Me ayudan?': 'Hi, I’m interested in something similar to “{t}” ({a}) by {n}. Can you help me?',
    'Archivo': 'Archive', 'Obra de archivo': 'Archive work', 'Preguntar por WhatsApp': 'Ask on WhatsApp',
    'Esta obra es de archivo y no está en la tienda. Si sigue disponible o quién la tiene hoy, se confirma con el artista.': 'This is an archive work and is not in the store. Whether it is still available, or who has it today, is confirmed with the artist.',
    'Hola, me interesa la pieza en barro «{t}» de {n}. ¿Está disponible?': 'Hi, I’m interested in the clay piece “{t}” by {n}. Is it available?', 'sin título': 'untitled', 'Pieza en barro': 'Clay piece', 'Cerámica · barro de alta temperatura': 'Ceramics · high-fire clay', 'Preguntar por esta pieza': 'Ask about this piece',
    'Esta pieza no está en la tienda: el título, las medidas, el precio y la disponibilidad se confirman con el artista.': 'This piece is not in the store: title, size, price and availability are confirmed with the artist.',
    'Escribe tu nombre y un WhatsApp de 10 dígitos.': 'Enter your name and a WhatsApp number of at least 10 digits.',
    'Hola, quiero hacer un encargo con {n}.': 'Hi, I’d like to commission a work from {n}.', 'Qué:': 'What:', 'Idea:': 'Idea:', 'Medida:': 'Size:', 'Para cuándo:': 'By when:', 'Presupuesto:': 'Budget:', 'Nombre:': 'Name:',
    'Casi listo.': 'Almost done.', 'Revisa tu solicitud y envíala por WhatsApp a CUCO ARTS; nosotros te conectamos con el artista:': 'Review your request and send it to CUCO ARTS on WhatsApp; we connect you with the artist:', 'Enviar por WhatsApp': 'Send on WhatsApp',
    'Reproducir {e} de Resis77e con {n}, {d}': 'Play Resis77e {e} with {n}, {d}', 'Resis77e, el podcast: un puño con micrófono sobre una llama': 'Resis77e, the podcast: a fist with a microphone over a flame', 'Podcast · Resis77e': 'Podcast · Resis77e',
    'En Resis77e': 'On Resis77e', 'Pasó por el estudio de {n} a platicar. Aquí está el episodio completo.': 'Dropped by {n}’s studio to talk. Here is the full episode.', 'Con': 'With', 'y CUCO ARTS': 'and CUCO ARTS',
    'Ver el episodio': 'Watch the episode', 'Ver su obra en la tienda': 'See their work in the store', 'Conocer Resis77e': 'Meet Resis77e', 'También en Resis77e': 'Also on Resis77e', 'Ver todos los episodios': 'See all episodes',
    'Resis77e, el podcast de su estudio': 'Resis77e, the podcast from the studio', 'Aquí se graba Resis77e con CUCO ARTS: artistas de la calle y la gráfica, de Monterrey y de fuera.': 'Resis77e is recorded here with CUCO ARTS: street and print artists, from Monterrey and beyond.',
    'Pared de stickers del estudio de {n}, donde se graba Resis77e': 'Sticker wall at {n}’s studio, where Resis77e is recorded', 'Se graba aquí': 'Recorded here', 'Episodios de Resis77e': 'Resis77e episodes', 'Seguir @{u}': 'Follow @{u}', 'Abrir: {t}': 'Open: {t}',
    /* barra interna, puentes y certificados */
    'Secciones del perfil': 'Profile sections', 'Historia': 'Story', 'Obra': 'Works', 'Certificado': 'Certificate', 'Encargos': 'Commissions', 'Taller': 'Studio', 'Preguntas': 'FAQ', 'Contratar': 'Hire', 'Moneda': 'Currency',
    'Más artistas': 'More artists', 'Conoce a otros autores de Monterrey': 'Meet other artists from Monterrey', 'Ver a los {n} artistas': 'See all {n} artists',
    'Próximo': 'Upcoming', 'Ya pasó': 'Past', 'En curso': 'On now', 'Mural': 'Mural', 'Mural en San Nicolás de los Garza': 'Mural in San Nicolás de los Garza', 'Dónde verlo': 'Where to see it',
    'Por ahora no hay fechas próximas. Estas son sus apariciones más recientes en la agenda de /mty.': 'No upcoming dates for now. These are the latest appearances in the /mty calendar.', 'Ver toda la agenda de arte en Monterrey →': 'See the whole Monterrey art calendar →',
    'Registro de CUCO ARTS': 'CUCO ARTS registry', 'Obra certificada': 'Certified work', 'Obras de {n} ya registradas con certificado digital: ficha, historia y fechas, con su código QR de verificación.': 'Works by {n} already registered with a digital certificate: record, story and dates, with a verification QR code (certificates in Spanish).',
    'el artista': 'the artist', 'Ver certificado': 'View certificate', 'Ver certificado de {t}, número {i}': 'View certificate for {t}, number {i}', 'N.º': 'No.',
    'Las obras vendidas en la tienda se están registrando con un certificado digital con código QR.': 'Works sold in the store are being registered with a digital certificate with a QR code.',
    '{a} ya cuenta con el suyo': '{a} already has its own', '{a} ya cuentan con el suyo': '{a} already have theirs', 'las demás se irán sumando.': 'the rest will be added over time.', 'Ver obra certificada': 'See certified work', 'Cada obra es original y viene firmada por el artista.': 'Each work is original and signed by the artist.',
    'Tipo de cambio de referencia ({f}); el cobro real lo define la tienda': 'Reference exchange rate ({f}); the store sets the actual charge', 'No se pudo obtener el tipo de cambio': 'Could not get the exchange rate',
  };
  const llena = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s);
  const tiene = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const tr = (s, v) => llena(en && tiene(UI, s) ? UI[s] : s, v);
  /* datos del catálogo (técnica, medidas): admite «técnica · año» */
  const dato = (s) => {
    const D = (window.CUCO_EN && window.CUCO_EN.datos) || {};
    if (!en || !s) return s;
    if (tiene(D, s)) return D[s];
    const m = /^(.*?)( · .*)$/.exec(s);
    if (m) return dato(m[1]) + m[2].replace(' · tirada de ', ' · edition of ');
    return s.replace(/ cm de diámetro$/, ' cm diameter');
  };
  const pre = en ? '/en' : '';
  window.PI = {
    en, lang: en ? 'en' : 'es', tr, dato,
    datos: '/artistas/datos/' + (en ? 'en/' : ''),
    perfil: (slug) => pre + '/artistas/' + slug,
    directorio: pre + '/artistas',
    obra: (id) => pre + '/tienda/index.html#/obra/' + id,
    artista: (slug) => pre + '/tienda/index.html#/artista/' + slug,
    tienda: pre + '/tienda/index.html',
  };
})();

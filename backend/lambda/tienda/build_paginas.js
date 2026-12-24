'use strict';
/* Genera las páginas de confianza de la tienda como HTML con dirección propia (/tienda/envios.html…):
 * las rutas con # no se indexan. CloudFront ya sirve los archivos con extensión sin cambios.
 * Uso: node backend/lambda/tienda/build_paginas.js   (volver a correr si cambian tarifas.json o faqData.js)
 * Origen de cada texto: TIENDA_PROPIA/PAGINAS_legales.md. */
const fs = require('fs'), path = require('path');
const T = require('./tarifas.json');
const { FAQ } = require('../../../frontend/src/components/landing/faqData.js');
const EN = require('./paginas_en');

/* Tienda en venta: con canónica y sin noindex. Las direcciones van en el sitemap desde scripts/prerender.js. */
const INDEXAR = true;
const SITIO = 'https://cucoarts.com';
const DESTINO = path.join(__dirname, '../../../frontend/public/tienda');
const CORREO = 'hello@cucoarts.com';
const PRIVACIDAD = 'privacidad.html';

/* Textos largos copiados del sitio y la tienda actuales (23-dic-2026). Cambios hechos: TIENDA_PROPIA/PAGINAS_legales.md. */
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const lineas = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
const terminos = () => { let n = 0; return lineas('terminos.txt').map((l) => (/^SECCIÓN \d+/.test(l) ? `<h2>${++n}. ${esc(l.replace(/^SECCIÓN \d+[:.]\s*/, ''))}</h2>` : l === 'DESCRIPCIÓN GENERAL' ? '<h2>Descripción general</h2>' : p(esc(l)))).join('\n'); };
const aviso = () => { let titulo = false; return lineas('aviso.txt').map((l) => { if (/^\d\d$/.test(l)) { titulo = true; return ''; } if (titulo) { titulo = false; return `<h2>${esc(l)}</h2>`; } return p(esc(l)); }).join('\n'); };

const p$ = (k) => '$' + T[k].monto.toLocaleString('en-US') + ' MXN';
const correo = `<a href="mailto:${CORREO}">${CORREO}</a>`;
const a = (href, texto) => `<a href="${href}">${texto}</a>`;
const h2 = (t, ...cuerpo) => `<section><h2>${t}</h2>${cuerpo.join('')}</section>`;
const p = (t) => `<p>${t}</p>`;
const ul = (l) => `<ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const plegable = (t, ...cuerpo) => `<details><summary>${t}</summary>${cuerpo.join('')}</details>`;
const faq = (q) => { const i = FAQ.es.items.find((x) => x.q === q); if (!i) throw new Error('Falta en faqData: ' + q); return i.a; };
const enTienda = (t) => t.replace('cucoarts.com/husky', a('https://cucoarts.com/husky', 'cucoarts.com/husky'));

const FUERA = 'Las obras que hoy se encuentran fuera de México (por ejemplo, en París) tienen un costo y un tiempo de envío distintos a los de esta página. Se cotizan antes de cobrar.';

const PAGINAS = [
  {
    archivo: 'envios.html', menu: 'Envíos', titulo: 'Envíos y entregas',
    descripcion: 'Entregas en el área de Monterrey, envíos a todo México y al extranjero: costos y plazos de la tienda CUCO ARTS.',
    cuerpo: [
      h2('En el área de Monterrey', ul([
        `A domicilio en Monterrey, San Pedro, San Nicolás, Guadalupe, Apodaca, Escobedo y Santa Catarina: <b>${p$('domicilio')}</b>. De 2 a 10 días hábiles.`,
        `A domicilio en Juárez, García y Santiago: <b>${p$('domicilio_350')}</b>. De 2 a 10 días hábiles.`,
        'Recoger con el artista: <b>gratis</b>. Cada artista guarda sus obras en el área metropolitana de Monterrey; el lugar se confirma por correo.',
        `Punto de entrega acordado en el área metropolitana: <b>${p$('punto')}</b>. El punto y la hora se acuerdan por correo.`,
      ])),
      h2('Resto de México', ul([
        `Envío nacional económico, para obra en papel sin marco: <b>${p$('economico')}</b>.`,
        `Envío nacional por DHL, para lienzo u obra enmarcada: <b>${p$('nacional')}</b>.`,
        'De 2 a 10 días hábiles. Te enviamos el número de guía cuando el pedido sale.',
      ])),
      h2('Playeras', p('Las playeras son <b>sobre pedido</b>: se entregan en <b>10 días hábiles</b>.'), ul([
        `A domicilio en el área de Monterrey, incluidos Juárez, García y Santiago: <b>${p$('playera_local')}</b>.`,
        `Envío nacional: <b>${p$('playera_nacional')}</b>.`,
        'Para pedidos solo de playeras, una vez por pedido. Si el pedido lleva también obra, aplica la tarifa de la obra. Recoger es gratis. En envíos al extranjero, el plazo se confirma por correo.',
      ])),
      h2('Estados Unidos, Unión Europea y Japón', p(`Tarifa base de <b>${p$('internacional')}</b>; el total se confirma por correo según la dirección. De 5 a 30 días naturales. Los impuestos y derechos de importación corren por cuenta de quien compra.`)),
      `<section class="inciso" id="fuera-de-mexico"><h2>Obras ubicadas fuera de México</h2>${p(FUERA)}${p(`Antes de pagar una de ellas, escríbenos a ${correo}.`)}</section>`,
      plegable('Enmarcado', p('El enmarcado se puede pedir al comprar. Se cotiza aparte y se cobra solo si lo apruebas, por transferencia o liga de pago; no se cobra junto con la obra.')),
      plegable('Empaque y seguro', p('La protección depende de la obra: plástico burbuja, cartón y madera cuando hace falta. Algunas telas pueden viajar sin bastidor, enrolladas en un tubo. Los envíos van con el seguro de la paquetería.')),
      plegable('Si llega dañada', p(`Avisa a ${correo} dentro de las 48 horas siguientes a la entrega, con fotografías del empaque y de la obra. Ver ${a('devoluciones.html', 'devoluciones y reembolsos')}.`)),
    ],
  },
  {
    archivo: 'devoluciones.html', menu: 'Devoluciones', titulo: 'Devoluciones y reembolsos',
    descripcion: '30 días para solicitar una devolución: cómo pedirla, reembolsos, obras dañadas y excepciones en la tienda CUCO ARTS.',
    cuerpo: [
      p('Queremos que estés contento con tu obra. Si necesitas devolverla, estas son las condiciones.'),
      h2('Plazo y estado de la obra', p('Tienes <b>30 días</b> desde que recibes tu pedido para solicitar una devolución. La obra debe estar nueva, sin usar y en su embalaje original, con tu comprobante de compra.')),
      h2('Cómo solicitar una devolución', `<ol><li>Escríbenos a ${correo} indicando tu número de pedido y el motivo de la devolución. No se aceptan devoluciones sin solicitud previa.</li><li>Te confirmaremos si la devolución procede y te indicaremos cómo enviarla.</li><li>Envía la obra por correo o paquetería a: CUCO ARTS, Olmeca 215-1, Guadalupe, Nuevo León.</li></ol>`,
        p('El costo del envío de regreso corre por cuenta del cliente. No cobramos ninguna cuota por procesar la devolución. En Monterrey y su área metropolitana la recogemos sin costo, coordinando por correo.'),
        p('Si la envías tú, empácala bien, fotografíala y asegúrala: no respondemos por daños durante el regreso.')),
      h2('Obras dañadas o con defecto', p(`Revisa tu pedido al recibirlo. Si llega dañado o con defecto, escríbenos a ${correo} <b>dentro de las 48 horas siguientes a la entrega</b>, con fotografías del empaque y de la obra, para evaluar y resolver el caso.`)),
      h2('Reembolso', p('Una vez que recibamos y revisemos la obra, te confirmaremos la aprobación. El reembolso se hará al método de pago original en un máximo de <b>10 días</b>. Tu banco puede tardar más en reflejarlo.'),
        p('Si pagaste por transferencia, el reembolso se hace por transferencia a la cuenta que nos indiques; te pediremos por correo el nombre del titular y la CLABE.')),
      h2('Cambios', p('No ofrecemos cambios. Si deseas otra obra, solicita la devolución de la primera y realiza una compra nueva.')),
      h2('Excepciones', p('No se aceptan devoluciones de:'), ul(['Obras por encargo, a medida o personalizadas.', 'Artículos en oferta.'])),
    ],
  },
  {
    archivo: 'condiciones.html', menu: 'Términos', titulo: 'Términos del servicio',
    descripcion: 'Términos del servicio de la tienda CUCO ARTS: pedidos, precios, envíos, propiedad intelectual y legislación.',
    cuerpo: [
      p('Las playeras se hacen sobre pedido y se entregan en 10 días hábiles.'),
      p('Ver también ' + a('devoluciones.html', 'devoluciones y reembolsos') + ', ' + a('envios.html', 'envíos y entregas') + ' y el ' + a(PRIVACIDAD, 'aviso de privacidad') + '.'),
      terminos(),
    ],
  },
  {
    archivo: 'privacidad.html', menu: 'Privacidad', titulo: 'Aviso de privacidad',
    descripcion: 'Qué datos recaba CUCO ARTS, para qué los usa y cómo ejercer tus derechos.',
    cuerpo: [aviso()],
  },
  {
    archivo: 'preguntas.html', menu: 'Preguntas', titulo: 'Preguntas frecuentes',
    descripcion: 'Envíos, devoluciones, pago, enmarcado y cómo vender tu obra en CUCO ARTS.',
    cuerpo: [
      h2('Sobre tu compra',
        plegable('¿Cuánto cuesta el envío y cuánto tarda?', p(`Depende de dónde estés y de la obra. Están todos los costos y plazos en ${a('envios.html', 'envíos y entregas')}. Las playeras son sobre pedido y se entregan en 10 días hábiles.`)),
        plegable('¿Puedo recoger mi obra?', p('Sí, gratis, con el artista en el área metropolitana de Monterrey. El lugar se confirma por correo.')),
        plegable('¿Cómo pago?', p('Con tarjeta, en la página segura de Stripe. CUCO ARTS no guarda los datos de tu tarjeta.')),
        plegable('¿Necesito crear una cuenta?', p('No. Puedes comprar sin cuenta.')),
        plegable('¿Puedo devolver una obra?', p(`Tienes 30 días desde que la recibes para solicitarlo. Ver ${a('devoluciones.html', 'condiciones de devolución')}.`)),
        plegable('¿Y si llega dañada?', p(`Escribe a ${correo} dentro de las 48 horas siguientes a la entrega, con fotos del empaque y de la obra.`)),
        plegable('¿La obra incluye marco?', p('Cada ficha lo indica. Puedes pedir enmarcado en tu carrito: se cotiza aparte y no se cobra junto con la obra.'))),
      h2('Sobre CUCO ARTS', ...['¿Qué es CUCO ARTS?', '¿CUCO ARTS es una galería de arte en Monterrey?', '¿Puedo encargar un mural o una obra a mi medida?', '¿Cómo puedo vender mi obra en la tienda?', '¿Cómo ayuda CUCO ARTS a la comunidad artística?']
        .map((q) => plegable(q, p(enTienda(faq(q)))))),
    ],
  },
  {
    archivo: 'nosotros.html', menu: 'Nosotros', titulo: 'Sobre CUCO ARTS',
    descripcion: 'CUCO ARTS es una plataforma para descubrir el arte y la cultura de Monterrey a través de sus artistas, espacios e historias.',
    cuerpo: [
      p('<b>Del norte de México explorando la cultura a través del arte</b>'),
      p(faq('¿Qué es CUCO ARTS?')),
      h2('Qué nos hace diferentes', p(faq('¿Qué hace diferente a CUCO ARTS?'))),
      `<div lang="en">${plegable('In English',
        p('CUCO ARTS is a platform for artistic and cultural discovery.'),
        p('It was created by art lovers—without formal art training, just a genuine passion for finding amazing works of art made by people with unique stories that reflect the true local culture around them.'),
        p('We invite you to enjoy culture with us through original artworks created by local makers. Our diverse catalog is as vibrant as each artist\'s story, and we\'ll continue adding more artists over time. Let us be your connection to the art world.'),
        p('Beyond our online catalog, we want to share our journey of discovering all kinds of artists, cultural events, and creatively inspiring places in Monterrey. Our goal is to help more people explore the creative world that surrounds us—and to find unique, one-of-a-kind pieces that add real stories to our lives.'),
        '<h3>Our team</h3>',
        p('The team behind this site is a group of art lovers passionate about connecting with creators around the world, learning about their history, culture, and traditions—the very things that shape the works we enjoy. We\'re excited to see this project grow, adding new artists to the catalog regularly so every visit feels fresh and different.'),
        p('Do you have a suggestion, or would you simply like to share your story with us? Write to us—let\'s start connecting.'))}</div>`,
      p(a('index.html#/', 'Ver las obras') + ' · ' + a('contacto.html', 'Escríbenos')),
    ],
  },
  {
    archivo: 'contacto.html', menu: 'Contacto', titulo: 'Contacto',
    descripcion: 'Escríbele a CUCO ARTS: dudas sobre obras, pedidos, envíos y devoluciones.',
    cuerpo: [
      p('¿Tienes una duda sobre una obra o tu pedido, una sugerencia o quieres compartir tu historia? Escríbenos.'),
      `<p class="centro"><a class="pill" href="mailto:${CORREO}">${CORREO}</a></p>`,
      '<p class="centro"><a class="pill" href="https://wa.me/528120321492" target="_blank" rel="noopener">WhatsApp (81) 2032-1492</a></p>',
      '<p class="centro">Teléfono: <a href="tel:+528120321492">(81) 2032-1492</a></p>',
      p('Para un pedido, incluye tu número de pedido. Para devoluciones, escríbenos antes de enviar cualquier producto, para coordinarla.'),
      h2('Redes', ul([['Instagram', 'https://www.instagram.com/cucoarts/'], ['Facebook', 'https://www.facebook.com/cucoarts'], ['TikTok', 'https://www.tiktok.com/@cucoarts.mx'], ['YouTube', 'https://www.youtube.com/@cucoarts'], ['X', 'https://x.com/cucoarts'], ['LinkedIn', 'https://www.linkedin.com/company/cucoarts']]
        .map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`))),
    ],
  },
];

/* Las dos versiones: español en /tienda/ e inglés en /en/tienda/. Los archivos (css, js, datos) son los mismos y viven en /tienda/. */
const IDIOMAS = {
  es: { carpeta: '/tienda/', destino: DESTINO, sufijo: 'Tienda CUCO ARTS', salto: 'Saltar al contenido', logo: 'CUCO ARTS, ir a las obras', tienda: 'Tienda', nav: ['Obras', 'Artistas', 'Exposiciones', 'Playeras'] },
  en: { carpeta: '/en/tienda/', destino: path.join(DESTINO, '../en/tienda'), sufijo: 'CUCO ARTS Store', salto: 'Skip to content', logo: 'CUCO ARTS, go to the works', tienda: 'Store', nav: ['Works', 'Artists', 'Exhibitions', 'T-shirts'] },
};
const alternas = (archivo) => ['es', 'en', 'x-default'].map((l) => `<link rel="alternate" hreflang="${l}" href="${SITIO}${IDIOMAS[l === 'en' ? 'en' : 'es'].carpeta}${archivo}">`).join('\n');
/* quien ya eligió inglés en el sitio y llega a la dirección en español pasa a la inglesa (mismo archivo, consulta y ancla) */
const A_INGLES = '<script>try{if(localStorage.getItem("cucoarts-lang")==="en"&&/^\\/tienda\\//.test(location.pathname))location.replace("/en"+location.pathname+location.search+location.hash)}catch(e){}</script>';
const RECUERDA_INGLES = '<script>try{localStorage.setItem("cucoarts-lang","en")}catch(e){}</script>';
const guion = (lang) => (lang === 'en' ? RECUERDA_INGLES : A_INGLES);
const BOTON_IDIOMA = '<button type="button" id="idioma" hidden></button>';

const html = (x, lang, paginas) => { const I = IDIOMAS[lang]; return `<!doctype html>
<!-- Generado por backend/lambda/tienda/build_paginas.js. No editar a mano. -->
<html lang="${lang}" data-cuco-lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${guion(lang)}
${INDEXAR ? `<link rel="canonical" href="${SITIO}${I.carpeta}${x.archivo}">` : '<meta name="robots" content="noindex,nofollow">'}
${alternas(x.archivo)}
<title>${x.titulo} · ${I.sufijo}</title>
<meta name="description" content="${x.descripcion}">
<link rel="stylesheet" href="/tienda/estilo.css">
<link rel="stylesheet" href="/tienda/paginas.css">
<link rel="stylesheet" href="/artistas/sitio/sitemenu.css">
<script>try{var t=localStorage.getItem("cucoarts-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body>
<a class="salto" href="#contenido">${I.salto}</a>
<header class="top">
  <div class="w top-in">
    <a class="logo" href="index.html#/" aria-label="${I.logo}"></a>
    <a class="etq" href="index.html#/">/tienda</a>
    <div class="cu-flota" data-cuco-menu><button class="pill" type="button" id="tema"></button></div>${BOTON_IDIOMA}
  </div>
  <nav class="w nav" aria-label="${I.tienda}">
    <a href="index.html#/">${I.nav[0]}</a>
    <a href="index.html#/artistas">${I.nav[1]}</a>
    <a href="index.html#/playeras">${I.nav[3]}</a>
    <a href="index.html#/exposiciones">${I.nav[2]}</a>
  </nav>
</header>
<script src="/sitio/cabecera.js" data-caja="[data-cuco-menu]" data-tema="#tema" data-idioma="#idioma" data-tienda="index.html"></script>
<main id="contenido" class="w texto-pag" tabindex="-1">
<h1>${x.titulo}</h1>
${x.cuerpo.join('\n')}
</main>
<footer class="pie"></footer>
<script src="/sitio/pie.js" data-en="footer.pie" data-origen="tienda"></script>
<script src="/tienda/paginas.js"></script>
<script src="/artistas/sitio/sitemenu.js" defer></script>
</body>
</html>
`; };

/* La app en inglés es el mismo index.html de la tienda, con rutas absolutas, el diccionario y el idioma marcado. */
function appEnIngles() {
  const I = IDIOMAS.en;
  let s = fs.readFileSync(path.join(DESTINO, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const cambia = (a, b) => { if (!s.includes(a)) throw new Error('tienda/index.html cambió y no encuentro: ' + a); s = s.split(a).join(b); };
  cambia('<html lang="es" data-cuco-lang="es">', '<html lang="en" data-cuco-lang="en">');
  cambia(`<link rel="canonical" href="${SITIO}/tienda/index.html">`, `<link rel="canonical" href="${SITIO}${I.carpeta}index.html">`);
  cambia(A_INGLES, RECUERDA_INGLES);
  cambia('<title>Tienda CUCO ARTS</title>', `<title>${I.sufijo}</title>`);
  cambia('<a class="salto" href="#contenido">Saltar al contenido</a>', `<a class="salto" href="#contenido">${I.salto}</a>`);
  cambia('aria-label="CUCO ARTS, ir a las obras"', `aria-label="${I.logo}"`);
  cambia('<nav class="w nav" aria-label="Tienda">', `<nav class="w nav" aria-label="${I.tienda}">`);
  cambia('data-nav="obras">Obras<', `data-nav="obras">${I.nav[0]}<`);
  cambia('data-nav="artistas">Artistas<', `data-nav="artistas">${I.nav[1]}<`);
  cambia('data-nav="playeras">Playeras<', `data-nav="playeras">${I.nav[3]}<`);
  cambia('data-nav="expos">Exposiciones<', `data-nav="expos">${I.nav[2]}<`);
  cambia('aria-label="Cédula de sala"', 'aria-label="Wall label"');
  cambia('<script src="datos.js"></script>', '<script src="/tienda/datos.js"></script>');
  cambia('<script src="/tienda/i18n.js"></script>', '<script src="/tienda/en.js"></script>\n<script src="/tienda/i18n.js"></script>');
  s = s.replace(/(<link rel="stylesheet" href=|<script src=)"(?!\/)([\w.-]+\.(?:css|js))"/g, '$1"/tienda/$2"');
  return s;
}

fs.mkdirSync(IDIOMAS.en.destino, { recursive: true });
const ingles = EN.armar({ T, PAGINAS, terminos, aviso, CORREO, p$, correo, a, h2, p, ul, plegable, enTienda });
for (const [lang, paginas] of [['es', PAGINAS], ['en', ingles]])
  for (const x of paginas) fs.writeFileSync(path.join(IDIOMAS[lang].destino, x.archivo), html(x, lang, paginas));
fs.writeFileSync(path.join(IDIOMAS.en.destino, 'index.html'), appEnIngles());
console.log(`Páginas generadas en /tienda y /en/tienda: ${PAGINAS.map((x) => x.archivo).join(', ')} (indexables: ${INDEXAR ? 'sí' : 'no'})`);

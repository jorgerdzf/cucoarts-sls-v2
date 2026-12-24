'use strict';

/* Las páginas de confianza en inglés (/en/tienda/…). Mismos datos que en español: tarifas.json y faqData.js.
 * Los textos legales largos (términos y privacidad) NO se traducen: se muestran en español con una nota en inglés. */
const { FAQ } = require('../../../frontend/src/components/landing/faqData.js');

const PAGINAS = [
  { archivo: 'envios.html', menu: 'Shipping' }, { archivo: 'devoluciones.html', menu: 'Returns' }, { archivo: 'condiciones.html', menu: 'Terms' },
  { archivo: 'privacidad.html', menu: 'Privacy' }, { archivo: 'preguntas.html', menu: 'FAQ' }, { archivo: 'nosotros.html', menu: 'About' }, { archivo: 'contacto.html', menu: 'Contact' },
];

/* La respuesta en inglés es la que ocupa el mismo lugar que la pregunta en español. */
const faq = (q) => {
  const i = FAQ.es.items.findIndex((x) => x.q === q);
  if (i < 0 || !FAQ.en.items[i]) throw new Error('Falta en faqData: ' + q);
  return FAQ.en.items[i];
};

function armar({ terminos, aviso, CORREO, p$, correo, a, h2, p, ul, plegable, enTienda }) {
  const soloEs = (cuerpo) => `<p class="inciso"><b>This document is available in Spanish only.</b> The Spanish text is the one that applies. Questions in English: ${correo}.</p><div lang="es">${cuerpo}</div>`;
  const pregunta = (q) => { const x = faq(q); return plegable(x.q, p(enTienda(x.a))); };
  const cuerpos = {
    'envios.html': {
      titulo: 'Shipping and delivery', descripcion: 'Delivery in the Monterrey area, shipping across Mexico and abroad: CUCO ARTS store rates and times.',
      cuerpo: [
        h2('In the Monterrey area', ul([
          `Home delivery in Monterrey, San Pedro, San Nicolás, Guadalupe, Apodaca, Escobedo and Santa Catarina: <b>${p$('domicilio')}</b>. 2 to 10 business days.`,
          `Home delivery in Juárez, García and Santiago: <b>${p$('domicilio_350')}</b>. 2 to 10 business days.`,
          'Pick up from the artist: <b>free</b>. Each artist keeps their works in the Monterrey metro area; the place is confirmed by email.',
          `Agreed meeting point in the metro area: <b>${p$('punto')}</b>. Place and time are agreed by email.`,
        ])),
        h2('Rest of Mexico', ul([
          `Economy shipping within Mexico, for unframed works on paper: <b>${p$('economico')}</b>.`,
          `DHL shipping within Mexico, for canvas or framed works: <b>${p$('nacional')}</b>.`,
          '2 to 10 business days. We send you the tracking number when the order ships.',
        ])),
        h2('T-shirts', p('T-shirts are <b>made to order</b>: delivery in <b>10 business days</b>.'), ul([
          `Home delivery in the Monterrey area, including Juárez, García and Santiago: <b>${p$('playera_local')}</b>.`,
          `Shipping within Mexico: <b>${p$('playera_nacional')}</b>.`,
          'For orders with only T-shirts, charged once per order. If the order also has artwork, the artwork rate applies. Pick up is free. For international shipments, the delivery time is confirmed by email.',
        ])),
        h2('United States, European Union and Japan', p(`Base rate of <b>${p$('internacional')}</b>; the total is confirmed by email according to the address. 5 to 30 calendar days. Import taxes and duties are paid by the buyer.`)),
        `<section class="inciso" id="fuera-de-mexico"><h2>Works located outside Mexico</h2>${p('Works that are currently outside Mexico (for example, in Paris) have different shipping costs and times from the ones on this page. We quote them before charging.')}${p(`Before paying for one of them, write to us at ${correo}.`)}</section>`,
        plegable('Framing', p('You can request framing when you buy. It is quoted separately and charged only if you approve, by bank transfer or payment link; it is not charged together with the artwork.')),
        plegable('Packing and insurance', p('Protection depends on the work: bubble wrap, cardboard and wood when needed. Some canvases may travel unstretched, rolled in a tube. Shipments carry the carrier\'s insurance.')),
        plegable('If it arrives damaged', p(`Write to ${correo} within 48 hours of delivery, with photos of the packaging and the work. See ${a('devoluciones.html', 'returns and refunds')}.`)),
      ],
    },
    'devoluciones.html': {
      titulo: 'Returns and refunds', descripcion: '30 days to request a return: how to ask for it, refunds, damaged works and exceptions in the CUCO ARTS store.',
      cuerpo: [
        p('We want you to be happy with your artwork. If you need to return it, these are the conditions.'),
        h2('Time limit and condition', p('You have <b>30 days</b> from delivery to request a return. The work must be new, unused and in its original packaging, with your proof of purchase.')),
        h2('How to request a return', `<ol><li>Write to ${correo} with your order number and the reason for the return. Returns without a prior request are not accepted.</li><li>We will confirm whether the return applies and tell you how to send it.</li><li>Send the work by mail or courier to: CUCO ARTS, Olmeca 215-1, Guadalupe, Nuevo León, Mexico.</li></ol>`,
          p('Return shipping is paid by the customer. We charge no fee for processing the return. In Monterrey and its metro area we pick it up at no cost, arranged by email.'),
          p('If you send it yourself, pack it well, photograph it and insure it: we are not responsible for damage on the way back.')),
        h2('Damaged or defective works', p(`Check your order when you receive it. If it arrives damaged or defective, write to ${correo} <b>within 48 hours of delivery</b>, with photos of the packaging and the work, so we can review and solve it.`)),
        h2('Refund', p('Once we receive and inspect the work, we will confirm the approval. The refund is made to the original payment method within <b>10 days</b> at most. Your bank may take longer to show it.'),
          p('If you paid by bank transfer, the refund is made by transfer to the account you give us; we will ask by email for the account holder name and the CLABE.')),
        h2('Exchanges', p('We do not offer exchanges. If you would like another work, return the first one and place a new order.')),
        h2('Exceptions', p('Returns are not accepted for:'), ul(['Commissioned, made-to-measure or personalized works.', 'Items on sale.'])),
      ],
    },
    'condiciones.html': {
      titulo: 'Terms of service', descripcion: 'CUCO ARTS store terms of service (available in Spanish).',
      cuerpo: [p('T-shirts are made to order and delivered in 10 business days.'), p('See also ' + a('devoluciones.html', 'returns and refunds') + ', ' + a('envios.html', 'shipping and delivery') + ' and the ' + a('privacidad.html', 'privacy notice') + '.'), soloEs(terminos())],
    },
    'privacidad.html': {
      titulo: 'Privacy notice', descripcion: 'CUCO ARTS privacy notice (available in Spanish).',
      cuerpo: [soloEs(aviso())],
    },
    'preguntas.html': {
      titulo: 'Frequently asked questions', descripcion: 'Shipping, returns, payment, framing and how to sell your work on CUCO ARTS.',
      cuerpo: [
        h2('About your purchase',
          plegable('How much is shipping and how long does it take?', p(`It depends on where you are and on the work. All costs and times are in ${a('envios.html', 'shipping and delivery')}. T-shirts are made to order and delivered in 10 business days.`)),
          plegable('Can I pick up my artwork?', p('Yes, for free, from the artist in the Monterrey metro area. The place is confirmed by email.')),
          plegable('How do I pay?', p('By card, on Stripe\'s secure page. CUCO ARTS does not store your card details.')),
          plegable('Do I need an account?', p('No. You can buy without one.')),
          plegable('Can I return a work?', p(`You have 30 days from delivery to request it. See ${a('devoluciones.html', 'return conditions')}.`)),
          plegable('What if it arrives damaged?', p(`Write to ${correo} within 48 hours of delivery, with photos of the packaging and the work.`)),
          plegable('Does the work include a frame?', p('Each artwork page says so. You can request framing in your cart: it is quoted separately and not charged with the work.'))),
        h2('About CUCO ARTS', ...['¿Qué es CUCO ARTS?', '¿CUCO ARTS es una galería de arte en Monterrey?', '¿Puedo encargar un mural o una obra a mi medida?', '¿Cómo puedo vender mi obra en la tienda?', '¿Cómo ayuda CUCO ARTS a la comunidad artística?'].map(pregunta)),
      ],
    },
    'nosotros.html': {
      titulo: 'About CUCO ARTS', descripcion: 'CUCO ARTS is a platform to discover the art and culture of Monterrey through its artists, spaces and stories.',
      cuerpo: [
        p('<b>From the north of Mexico, exploring culture through art</b>'),
        p(faq('¿Qué es CUCO ARTS?').a),
        h2('What makes us different', p(faq('¿Qué hace diferente a CUCO ARTS?').a)),
        h2('Our story',
          p('CUCO ARTS was created by art lovers, without formal art training, just a genuine passion for finding amazing works of art made by people with unique stories that reflect the true local culture around them.'),
          p('We invite you to enjoy culture with us through original artworks created by local makers. Our diverse catalog is as vibrant as each artist\'s story, and we\'ll continue adding more artists over time. Let us be your connection to the art world.'),
          p('Beyond our online catalog, we want to share our journey of discovering all kinds of artists, cultural events, and creatively inspiring places in Monterrey.')),
        h2('Our team', p('The team behind this site is a group of art lovers passionate about connecting with creators around the world, learning about their history, culture, and traditions. Do you have a suggestion, or would you simply like to share your story with us? Write to us.')),
        p(a('index.html#/', 'See the works') + ' · ' + a('contacto.html', 'Write to us')),
      ],
    },
    'contacto.html': {
      titulo: 'Contact', descripcion: 'Write to CUCO ARTS: questions about works, orders, shipping and returns.',
      cuerpo: [
        p('A question about a work or your order, a suggestion, or a story you want to share? Write to us.'),
        `<p class="centro"><a class="pill" href="mailto:${CORREO}">${CORREO}</a></p>`,
        '<p class="centro"><a class="pill" href="https://wa.me/528120321492" target="_blank" rel="noopener">WhatsApp +52 81 2032 1492</a></p>',
        '<p class="centro">Phone: <a href="tel:+528120321492">+52 81 2032 1492</a></p>',
        p('For an order, include your order number. For returns, write to us before sending anything, so we can arrange it.'),
        h2('Social media', ul([['Instagram', 'https://www.instagram.com/cucoarts/'], ['Facebook', 'https://www.facebook.com/cucoarts'], ['TikTok', 'https://www.tiktok.com/@cucoarts.mx'], ['YouTube', 'https://www.youtube.com/@cucoarts'], ['X', 'https://x.com/cucoarts'], ['LinkedIn', 'https://www.linkedin.com/company/cucoarts']]
          .map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`))),
      ],
    },
  };
  return PAGINAS.map((x) => ({ ...x, ...cuerpos[x.archivo] }));
}

module.exports = { PAGINAS, armar };

/* Genera ../datos.js para el prototipo de diseño. Solo LEE: products.json público (GET) y los JSON ya publicados de cucoarts.com.
   Escribe frontend/public/tienda/datos.js.
   Uso: MTY=<ruta a 03_data.js> node build_datos.js   (REPO=ruta opcional al frontend/public ya publicado) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { paraWeb } = require('./fotos_propias');
const PUB = process.env.REPO || path.join(__dirname, '../../../frontend/public');
const TIENDA = path.join(__dirname, '../../../frontend/public/tienda');
const DATOS = PUB + '/artistas/datos';
const WEB = 'https://cucoarts.com';
const leer = f => JSON.parse(fs.readFileSync(f, 'utf8'));
/* Artistas de la tienda que también pintan murales */
const MURALISTAS = ['dario-diario', 'greometria', 'mizael-valero', 'frida-balderas', 'correoppola', 'eliezer-blanco', 'lindara', 'tankez77'];
const MTY = process.env.MTY;
if (!MTY) { console.error('Falta MTY=<ruta a 03_data.js de la agenda>'); process.exit(1); }
const limpio = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const clave = s => limpio(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* HUSKY: fuente cucoarts.com/husky (huskyCopy.ts) y /mty/e/husky-expo.html */
const HUSKY = {
  id: 'husky', titulo: 'La ciudad más allá de los estadios', sede: 'HUSKY Coffee Shop', direccion: 'Morelos 302, Santiago, N.L. 67310',
  inicio: '25 de junio de 2026', fin: '30 de noviembre de 2026', inicioISO: '2026-06-25', finISO: '2026-11-30', estado: 'Concluida', entrada: 'Libre', zona: 'Sur · Santiago, N.L.',
  texto: 'Exposición temporal de arte local dentro de HUSKY Coffee Shop. Una mirada a la cultura de Monterrey más allá de los estadios, a través de los ojos de quienes viven y crean aquí.',
  mty: WEB + '/mty/e/husky-expo.html', pagina: WEB + '/husky',
  fotos: [1, 2, 3].map(n => `${WEB}/husky/husky-${n}.jpg`), credito: 'Foto: CUCO ARTS · HUSKY Coffee Shop',
  artistas: ['ana-ahedo', 'chema-chapa', 'correoppola', 'dario-diario', 'eliezer-blanco', 'greometria', 'jhoseph-mata', 'mizael-valero', 'porras-visual', 'romualdo-castaneda', 'salvador-lopez', 'tankez77'],
  obras: ['ventana-al-cerro-de-la-silla-painting', 'ya-no-te-quiere-mx-original-painting', 'paisaje-nevado-mx-original-framed-painting', 'abstraccion-2-mx-original-painting', 'abstraccion-4-mx-original-painting', 'nenufares-x-mx-original-painting'],
  dinamicas: ['Photowalk por Santiago con fotógrafas y fotógrafos locales', 'Entrevistas con artistas y fotógrafos'],
};

(async () => {
  const productos = [];
  for (let p = 1; p < 10; p++) {
    const r = await fetch(`https://store.cucoarts.com/products.json?limit=250&page=${p}`);
    if (!r.ok) throw new Error('products.json ' + r.status);
    const { products } = await r.json();
    productos.push(...products);
    if (products.length < 250) break;
  }

  const artistas = {};
  for (const f of fs.readdirSync(DATOS).filter(f => f.endsWith('-obras.json'))) {
    const slug = f.replace('-obras.json', '');
    const a = leer(`${DATOS}/${slug}.json`);
    const abs = u => u ? (u.startsWith('http') ? u : WEB + u) : null;
    artistas[slug] = { slug, nombre: a.nombre, ubicacion: a.ubicacion, tagline: a.tagline, intro: a.intro, ig: a.ig,
      retrato: abs(a.retrato), retratoAlt: a.retrato_alt || 'Retrato de ' + a.nombre, mini: abs(a.retrato_mini),
      encargo: !!a.encargo?.intro, mural: MURALISTAS.includes(slug), perfil: `${WEB}/artistas/${slug}`, eventos: [], murales: [], episodios: [] };
  }
  const extra = {};
  for (const slug in artistas) for (const o of leer(`${DATOS}/${slug}-obras.json`).obras) extra[o.id] = o;

  /* Eventos: los de la agenda /mty que nombran al artista y tienen página publicada. Murales: donde-verlo.json */
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(MTY, 'utf8') + '\n;globalThis.E=EVENTS;globalThis.P=PLACES', ctx);
  const sede = id => { const p = Array.isArray(ctx.P) ? ctx.P.find(x => x.id === id) : ctx.P[id]; return p ? p.nombre || p.n || null : null; };
  for (const e of ctx.E) for (const s of e.artistas || []) if (artistas[s] && fs.existsSync(`${PUB}/mty/e/${e.id}.html`))
    artistas[s].eventos.push({ titulo: e.titulo, lugar: sede(e.lugar), inicio: e.inicio, fin: e.fin || null, incierto: !!e.finIncierto, url: `${WEB}/mty/e/${e.id}.html` });
  const dv = leer(`${DATOS}/donde-verlo.json`).artistas;
  for (const s in dv) if (artistas[s]) artistas[s].murales = dv[s].murales.map(m => ({ donde: m.donde, url: WEB + '/mty/arte-urbano' }));
  for (const e of leer(`${DATOS}/resis77e.json`).episodios) if (e.slug && artistas[e.slug])
    artistas[e.slug].episodios.push({ etiqueta: e.etiqueta, titulo: e.titulo, url: 'https://www.youtube.com/watch?v=' + e.yt });

  const certs = {};
  const dirC = PUB + '/certificado/datos';
  for (const f of fs.readdirSync(dirC).filter(f => /^CA-.*\.json$/.test(f))) {
    const c = leer(`${dirC}/${f}`);
    const h = (c.artista.tienda || '').split('/products/')[1];
    if (h) certs[h] = { id: c.id, url: `${WEB}/certificado/${c.id}`, sello: c.sello_txt || '' };
  }

  const obras = [], omitidas = [];
  for (const p of productos) {
    const slug = clave(p.vendor), x = extra[p.handle];
    if (!artistas[slug] || /t-shirt|graphic tee/i.test(p.title + p.handle) || x?.categoria === 'prenda') { omitidas.push(p.handle); continue; }
    const body = p.body_html || '';
    const li = k => limpio((body.match(new RegExp(`<strong>\\s*${k}:?\\s*</strong>([\\s\\S]*?)</li>`, 'i')) || [])[1]);
    const v = p.variants[0];
    const tecnica = x?.tecnica || li('Medium');
    const medidas = x?.medidas || li('Dimensions');
    /* medidas: «A × B cm» (o A × B × C) y «N cm de diámetro» */
    let dims = null;
    const d = String(medidas || '').match(/^([\d.]+)\s*(?:cm\s*)?[×x]\s*([\d.]+)(?:\s*[×x]\s*([\d.]+))?\s*cm$/);
    const dia = String(medidas || '').match(/^([\d.]+)\s*cm de diámetro$/);
    const img0 = p.images[0];
    if (dia) dims = { w: +dia[1], h: +dia[1], redonda: true };
    else if (d) {
      let w = +d[1], h = +d[2];
      const r = img0 ? img0.width / img0.height : 1;
      if ((r > 1.05 && w < h) || (r < .95 && w > h)) [w, h] = [h, w];
      /* el catálogo no dice cuál es ancho y cuál alto: solo se sabe si la foto no es cuadrada */
      dims = { w, h, fondo: d[3] ? +d[3] : 0, dudosa: w !== h && r >= .95 && r <= 1.05 };
    }
    const impresa = /grabado|serigraf|litograf|risograf|linograb|aguafuerte|aguatinta|punta seca|placa perdida|impres|print|etching|silkscreen/i.test(tecnica + ' ' + li('Medium'))
      || ['grabado', 'serigrafia'].includes(x?.categoria);
    const artistaTxt = li('Artist');
    obras.push({
      h: p.handle, t: x?.titulo || limpio(p.title.split(/\s[–—]\s/)[0]), a: slug,
      /* crédito distinto al de la cuenta (p. ej. obra de la mamá de la artista): se respeta lo que dice la tienda */
      autor: artistaTxt && clave(artistaTxt) !== slug ? artistaTxt.replace(/^Ana Ahedo' mom (.*)$/, '$1 (mamá de Ana Ahedo)') : null,
      colab: li('In collaboration with') || null,
      precio: Math.round(+v.price), disp: p.variants.some(s => s.available), stock: x ? x.existencia : null,
      tecnica: tecnica || null, cat: x?.categoria || null, medidas: medidas || null, dims, impresa,
      edicion: (li('Medium').match(/\((\d+\/\d+)\)/) || [])[1] || null,
      marco: x?.marco || (/Frame included|Framing included/i.test(body) ? 'incluido' : /Frame not included/i.test(body) ? 'no incluido' : /Fram(e|ing)( is)? optional|Custom framing/i.test(body) ? 'opcional' : null),
      hecho: x?.hecho_en || li('Made in').replace(/,\s*(NL,\s*)?(MX|México)$/, '') || null,
      enrollada: /unstretched and rolled/i.test(body),
      imgs: p.images.map(i => ({ u: paraWeb(i.src), w: i.width, h: i.height })),
      cert: certs[p.handle] || null, husky: HUSKY.obras.includes(p.handle),
      url: 'https://store.cucoarts.com/products/' + p.handle, fecha: p.published_at,
    });
  }
  /* Lo que ya estaba publicado y la tienda dejó de listar NO desaparece: queda archivado como vendido. */
  const previo = path.join(TIENDA, 'datos.js');
  if (fs.existsSync(previo)) {
    const antes = { window: {} }; vm.createContext(antes); vm.runInContext(fs.readFileSync(previo, 'utf8'), antes);
    const hay = new Set(obras.map(o => o.h));
    for (const o of antes.window.CUCO.obras) if (!hay.has(o.h)) {
      obras.push({ ...o, disp: false, stock: 0 });
      artistas[o.a] ??= antes.window.CUCO.artistas[o.a];
    }
  }
  const conObra = new Set(obras.map(o => o.a));
  for (const s in artistas) if (!conObra.has(s)) delete artistas[s];
  const sinCopia = obras.flatMap(o => o.imgs.filter(i => !i.u.startsWith('/fotos/')).map(() => o.h));
  if (sinCopia.length) console.warn(`AVISO: ${sinCopia.length} fotos sin copia propia (quedan las de Shopify): ${[...new Set(sinCopia)].join(', ')}`);
  const faltan = HUSKY.obras.filter(h => !obras.some(o => o.h === h));
  const hoy = new Date().toLocaleDateString('en-CA'); // fecha local, no UTC
  fs.writeFileSync(path.join(TIENDA, 'datos.js'), '/* Generado por backend/lambda/tienda/build_datos.js. No editar a mano. */\nwindow.CUCO=' + JSON.stringify({ generado: hoy, artistas, obras, husky: HUSKY }) + ';\n');
  const sin = k => obras.filter(o => !o[k]).length;
  console.log({ productos: productos.length, obras: obras.length, omitidas: omitidas.length, artistas: Object.keys(artistas).length,
    disponibles: obras.filter(o => o.disp).length, sinDims: sin('dims'), sinTecnica: sin('tecnica'), sinMarco: sin('marco'), sinHecho: sin('hecho'), sinStock: obras.filter(o => o.stock == null).length,
    cert: obras.filter(o => o.cert).map(o => o.h), huskyFaltan: faltan, unaImagen: obras.filter(o => o.imgs.length < 2).length,
    anio: obras.filter(o => /·\s*(19|20)\d\d/.test(o.tecnica || '')).length, creditoDistinto: obras.filter(o => o.autor).map(o => o.autor) });
})();

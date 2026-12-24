/* Directorio /artistas: parte de la página publicada en español. Le pone los enlaces a la tienda propia (se puede
   repetir sin efecto) y arma la versión en inglés cambiando solo el texto; la estructura y los filtros son los mismos. */
'use strict';

const PALABRAS = { Centro: 'Downtown', Norte: 'North', Oriente: 'East', Sur: 'South', Poniente: 'West', Pintura: 'Painting', 'Óleo': 'Oil', Grabado: 'Printmaking', 'Serigrafía': 'Screen print', 'Risografía': 'Risograph', 'Acuarela y tinta': 'Watercolor and ink', Dibujo: 'Drawing', Escultura: 'Sculpture', 'Ilustración': 'Illustration', 'Mural y arte urbano': 'Mural and street art' };
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const VIVA_JS = `<script src="/artistas/viva.js"></script>
<script>
/* obra de la semana: precio y disponibilidad de la tienda al momento (solo si la tarjeta está a la vista) */
(function(){var s=document.getElementById('semana');if(!s||s.dataset.old==='1'||!window.CUCO_VIVA)return;var h=s.querySelector('a.marco').getAttribute('href').split('#/obra/')[1];if(!h)return;h=h.split('?')[0];var en=document.documentElement.lang==='en';
 CUCO_VIVA.catalogo().then(function(c){var o=c.obras.filter(function(x){return x.h===h})[0];if(!o)return;var n=o.disp?Math.max(1,o.stock||1):0;
  s.querySelectorAll('.fi div').forEach(function(f){var k=f.firstChild.textContent,v=f.lastChild;if(k==='Precio'||k==='Price')v.textContent='$'+o.precio.toLocaleString('en-US')+' MXN';
   if(k==='Disponibles'||k==='Available')v.textContent=n?n+(en?(n===1?' piece':' pieces'):(n===1?' pieza':' piezas')):(en?'Sold out':'Agotada')})}).catch(function(){})})();
</script>
`;

function enlaces(h) {
  return h
    .replace(/https:\/\/store\.cucoarts\.com\/collections\/([a-z0-9-]+)/g, (m, s) => '/artistas/' + (s === 'jmr' ? 'jhoseph-mata' : s) + '#obra')
    .replace(/\/tienda\/index\.html#\/artista\/([a-z0-9-]+)/g, '/artistas/$1#obra')
    .replace(/aria-label="Ver la obra de ([^"]*) en la tienda"/g, 'aria-label="Ver la obra de $1"')
    .replace(/https:\/\/store\.cucoarts\.com\/products\/([a-z0-9-]+)(\?[^"]*)?/g, (m, p) => '/tienda/index.html#/obra/' + p)
    .replace(/(<a [^>]*href="\/tienda\/[^"]*") target="_blank" rel="noopener"/g, '$1')
    .replace(/(<a [^>]*href="\/tienda\/[^"]*"[^>]*>(?:(?!<\/a>).)*?)<b class="ar ne" aria-hidden="true">↗<\/b>/g, '$1<b class="ar" aria-hidden="true">→</b>')
    .replace('href="https://store.cucoarts.com"', 'href="/tienda/index.html"');
}

module.exports = function directorio(html, { alternas, alIngles }) {
  let es = enlaces(html.replace(/\r\n/g, '\n'));
  if (!es.includes('hreflang="en"')) es = es.replace('<link rel="canonical" href="https://cucoarts.com/artistas">', (m) => m + '\n' + alternas);
  if (!es.includes('location.replace("/en"')) es = es.replace('<meta charset="utf-8">', (m) => m + '\n' + alIngles);
  if (!es.includes('data-cuco-lang')) es = es.replace('<html lang="es">', '<html lang="es" data-cuco-lang="es">');
  if (!es.includes('/artistas/viva.js')) es = es.replace('<script src="/artistas/sitio/sitio.js"', (m) => VIVA_JS + m);

  if (!es.includes('/sitio/arriba.js')) es = es.replace('<script src="/artistas/sitio/sitio.js"', (m) => '<script src="/sitio/arriba.js" defer></script>\n' + m);

  const falta = [];
  let en = es.replace(alIngles + '\n', '');
  const R = (de, a) => { if (!en.includes(de)) falta.push(de.slice(0, 80)); en = en.split(de).join(a); };
  R('<html lang="es" data-cuco-lang="es">', '<!-- Generado por frontend/scripts/perfiles.js. No editar a mano. -->\n<html lang="en" data-cuco-lang="en">');
  R('<link rel="canonical" href="https://cucoarts.com/artistas">', '<link rel="canonical" href="https://cucoarts.com/en/artistas">');
  R('<meta property="og:url" content="https://cucoarts.com/artistas">', '<meta property="og:url" content="https://cucoarts.com/en/artistas">');
  R('content="es_MX"', 'content="en_US"');
  R('"inLanguage":"es-MX"', '"inLanguage":"en"');
  R('"@id":"https://cucoarts.com/artistas#pagina"', '"@id":"https://cucoarts.com/en/artistas#pagina"');
  R('"url":"https://cucoarts.com/artistas",', '"url":"https://cucoarts.com/en/artistas",');
  R('Artistas de Monterrey: obra original y clases · CUCO ARTS', 'Monterrey artists: original work and classes · CUCO ARTS');
  const n = (/Conoce a (\d+) artistas/.exec(en) || [])[1];
  R(`Conoce a ${n} artistas de Monterrey y su área metropolitana: su historia, obra original y clases de arte por municipio. Un catálogo armado con cada artista.`,
    `Meet ${n} artists from Monterrey and its metro area: their story, original work and art classes by municipality. A catalog put together with each artist.`);
  R('Mosaico de retratos de los artistas de CUCO ARTS', 'Mosaic of portraits of the CUCO ARTS artists');
  en = en.replace(/(href=")\/artistas\/([a-z0-9-]+(?:\?ref=|#obra))/g, '$1/en/artistas/$2').replace(/href="\/tienda\//g, 'href="/en/tienda/');
  R('>Tienda</a>', '>Store</a>');
  R('<h1>Artistas de Monterrey</h1>', '<h1>Monterrey artists</h1>');
  R('Autores locales con una historia única', 'Local creators with a unique story');
  R('Conoce quiénes son, cómo trabajan y qué obra tienen. Entra a su perfil para comprar una pieza original, tomar una clase o encargar la tuya.', 'Find out who they are, how they work and what they have made. Visit a profile to buy an original piece, take a class or commission your own.');
  R('Obra elegida junto a cada artista', 'Work chosen together with each artist');
  R('Artistas que trabajan con calidad', 'Artists who work with quality');
  R('Conocemos su trabajo y su proceso antes de ponerlo aquí.', 'We know their work and process before putting it here.');
  R('Cumplimos lo que prometemos', 'We keep our promises');
  R('Nos comprometemos con la entrega de cada obra, en colaboración con el artista.', 'We commit to delivering every work, together with the artist.');
  R('aria-label="Qué quieres ver"', 'aria-label="What do you want to see"');
  R('data-v="art" aria-selected="true" aria-controls="pn-art" type="button">Artistas<', 'data-v="art" aria-selected="true" aria-controls="pn-art" type="button">Artists<');
  R('🎓 Clases y talleres<', '🎓 Classes and workshops<');
  R('aria-label="Filtrar por zona, técnica o nombre"', 'aria-label="Filter by zone, technique or name"');
  R('<span class="t">Filtrar</span>', '<span class="t">Filter</span>');
  R('Buscar artista, técnica o municipio', 'Search artist, technique or municipality');
  R('placeholder="Buscar artista o técnica"', 'placeholder="Search artist or technique"');
  R('<span class="gl">Zona</span>', '<span class="gl">Zone</span>');
  R('<span class="gl">Técnica</span>', '<span class="gl">Technique</span>');
  R('<span class="gv" id="gvz">Todas</span>', '<span class="gv" id="gvz">All</span>');
  R('<span class="gv" id="gvt">Todas</span>', '<span class="gv" id="gvt">All</span>');
  R('aria-label="Filtrar por zona"', 'aria-label="Filter by zone"');
  R('aria-label="Filtrar por técnica"', 'aria-label="Filter by technique"');
  R('aria-pressed="true">Todas</button>', 'aria-pressed="true">All</button>');
  R('>16 artistas</p>'.replace('16', n), `>${n} artists</p>`);
  R('Quitar filtros', 'Clear filters');
  R('<h2 class="sr">Artistas</h2>', '<h2 class="sr">Artists</h2>');
  for (const [de, a] of Object.entries(PALABRAS)) {
    en = en.replace(new RegExp(`(<span class="zc mono"[^>]*>|</i>|</span>)${rx(de)}(</span>|</button>)`, 'g'), `$1${a}$2`)
      .split(`aria-label="${de}" title="${de}"`).join(`aria-label="${a}" title="${a}"`);
  }
  /* la búsqueda también encuentra las palabras en inglés */
  en = en.replace(/ data-q="([^"]*)"/g, (m, q) => ` data-q="${q} ${Object.entries(PALABRAS).filter(([de]) => q.includes(de.toLowerCase())).map(([, a]) => a.toLowerCase()).join(' ')}"`);
  R('aria-label="Conocer a ', 'aria-label="Meet ');
  R('alt="Retrato de ', 'alt="Portrait of ');
  R('<span>Conocer</span>', '<span>Meet</span>');
  en = en.replace(/aria-label="Ver la obra de ([^"]*)"/g, 'aria-label="See work by $1"');
  R('<span class="su">Su </span>obra', '<span class="su">Their </span>work');
  R('title="Da clases" aria-label="Da clases"', 'title="Teaches classes" aria-label="Teaches classes"');
  R('<span class="lg"> Clases</span>', '<span class="lg"> Classes</span>');
  R('Invitado · RESIS77E', 'Guest · RESIS77E');
  R('⭐ Esta semana', '⭐ This week');
  R('Esta<br>semana', 'This<br>week');
  R('Obra de la semana · del 23 de noviembre', 'Work of the week · from November 23');
  en = en.replace(/aria-label="Ver ([^"]*) en la tienda"/g, 'aria-label="See $1 in the store"').replace(/alt="([^"]*), de ([^"]*)"/g, 'alt="$1, by $2"');
  R('<p class="ci mono">De ', '<p class="ci mono">By ');
  for (const [de, a] of [['Técnica', 'Technique'], ['Soporte', 'Support'], ['Edición', 'Edition'], ['Medidas', 'Size'], ['Disponibles', 'Available'], ['Precio', 'Price']]) R(`<dt class="mono">${de}</dt>`, `<dt class="mono">${a}</dt>`);
  en = en.replace('<dd>Risografía</dd>', '<dd>Risograph</dd>').replace('<dd>Cartulina Bristol blanca de 240 g</dd>', '<dd>240 g white Bristol board</dd>').replace(/<dd>Tirada de (\d+)<\/dd>/, '<dd>Edition of $1</dd>').replace(/<dd>(\d+) piezas<\/dd>/, '<dd>$1 pieces</dd>');
  R('<span>Ver en la tienda</span>', '<span>See in the store</span>');
  R('Artista de la semana', 'Artist of the week');
  en = en.replace(/· Zona (Downtown|North|East|South|West|Centro|Norte|Oriente|Sur|Poniente)</g, (m, z) => `· ${PALABRAS[z] || z} zone<`);
  R('Ningún artista coincide con esos filtros.', 'No artist matches those filters.');
  R('Dónde tomar clases', 'Where to take classes');
  R('Clases y talleres de arte en Monterrey y su área metropolitana', 'Art classes and workshops in Monterrey and its metro area');
  R('Estos artistas dan clases o reciben visitas en estos espacios. Entra a su perfil para pedir informes.', 'These artists teach or welcome visitors at these spaces. Visit their profile to ask for information.');
  for (const [de, a] of [['Clases de dibujo y pintura', 'Drawing and painting classes'], ['Clases en galería', 'Classes at the gallery'], ['Taller y clases', 'Studio and classes'], ['Clases en centro de artes', 'Classes at an arts center']]) R(`🎓 ${de}<`, `🎓 ${a}<`);
  R('<span>Con <b>', '<span>With <b>');
  R('aria-label="Cómo llegar a ', 'aria-label="Directions to ');
  R('<span>Cómo llegar</span>', '<span>Directions</span>');
  R('<span>Perfil</span>', '<span>Profile</span>');
  R('Ningún espacio coincide con esos filtros. Prueba con otra zona o quita filtros.', 'No space matches those filters. Try another zone or clear the filters.');
  R('<h2>¿Eres artista?</h2>', '<h2>Are you an artist?</h2>');
  R('CUCO ARTS es una plataforma de descubrimiento del arte y la cultura de Monterrey. Si quieres que tu obra esté aquí, escríbenos.', 'CUCO ARTS is a platform for discovering Monterrey’s art and culture. If you want your work to be here, write to us.');
  R('href="/#vende"><span>Vende tu obra</span>', 'href="/en#vende"><span>Sell your work</span>');
  /* textos que arma el script de la página */
  R("w=vista==='art'?['artista','artistas']:['espacio','espacios']", "w=vista==='art'?['artist','artists']:['space','spaces']");
  R("gz.textContent=zona||'Todas';gt.textContent=tec||'Todas'", `var P=${JSON.stringify(PALABRAS)};gz.textContent=P[zona]||'All';gt.textContent=P[tec]||'All'`);
  return { es, en, falta };
};

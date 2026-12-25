/* Eventos de cada artista para su perfil: artistas/datos/donde-verlo.json.
   Fuente única: la agenda publicada (mty/index.html). Cuenta EVENTS[].artistas y los participantes cuyo Instagram
   coincide exacto con un perfil; solo eventos con página en mty/e/. Los murales se conservan como están.
   Uso: node scripts/donde-verlo.js [public|build]   (por defecto public; postbuild lo corre sobre build) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const BASE = path.resolve(__dirname, '..', process.argv[2] || 'public');
const html = fs.readFileSync(path.join(BASE, 'mty/index.html'), 'utf8');

/* lee `const NOMBRE = {...}` del HTML sin ejecutar el resto de la app */
function bloque(nombre) {
  const m = new RegExp('const ' + nombre + '\\s*=\\s*').exec(html);
  if (!m) throw new Error('mty/index.html: no encuentro ' + nombre);
  const ini = m.index + m[0].length;
  let prof = 0, q = null, i = ini;
  for (; i < html.length; i++) {
    const c = html[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') q = c;
    else if (c === '/' && html[i + 1] === '*') i = html.indexOf('*/', i) + 1;
    else if (c === '/' && html[i + 1] === '/') i = html.indexOf('\n', i);
    else if ('[{('.includes(c)) prof++;
    else if (']})'.includes(c) && !--prof) break;
  }
  return vm.runInNewContext('(' + html.slice(ini, i + 1) + ')');
}

const EVENTS = bloque('EVENTS'), PLACES = bloque('PLACES'), ARTISTAS = bloque('ARTISTAS');
const perfiles = JSON.parse(fs.readFileSync(path.join(BASE, 'artistas/indice.json'), 'utf8')).artistas;
const destino = path.join(BASE, 'artistas/datos/donde-verlo.json');
const previo = JSON.parse(fs.readFileSync(destino, 'utf8')).artistas;
const ZONA = { centro: 'Centro', norte: 'Norte', oriente: 'Oriente', sur: 'Sur', poniente: 'Poniente' };

const por = {};
for (const p of perfiles) {
  const es = (id) => id === p.slug || (p.ig && ARTISTAS[id] && String(ARTISTAS[id].ig).toLowerCase() === p.ig.toLowerCase());
  const eventos = EVENTS
    .filter((e) => [...(e.artistas || []), ...(e.participantes || []).flatMap((g) => g.ids || [])].some(es))
    .filter((e) => fs.existsSync(path.join(BASE, 'mty/e', e.id + '.html')))
    .map((e) => {
      const l = PLACES[e.lugar] || {};
      return { id: e.id, titulo: e.titulo, titulo_en: e.titulo_en || e.titulo, lugar: l.nombre || l.corto || null,
        zona: ZONA[l.zona] || null, inicio: e.inicio || null, fin: e.fin || null, img: (e.imgs || [])[0] || null };
    })
    .sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)));
  const murales = (previo[p.slug] && previo[p.slug].murales) || [];
  if (eventos.length || murales.length) por[p.slug] = { eventos, murales };
}

fs.writeFileSync(destino, JSON.stringify({ _nota: 'Generado por scripts/donde-verlo.js desde mty/index.html. No editar a mano.', artistas: por }));
console.log('Eventos por perfil:', Object.entries(por).map(([s, v]) => s + ' ' + v.eventos.length).join(', '));

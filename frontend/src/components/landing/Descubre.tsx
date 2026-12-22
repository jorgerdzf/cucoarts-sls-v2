import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { COPY } from './copy';
import { Icon, STORE, useTheme } from './Landing';
import { useLang, lp } from './lang';
import { Cycler } from './Cycler';
import { POOL, PoolItem } from './pool';
import { PERFIL_POR_NOMBRE } from './perfiles';
import { applySeo } from './seo';
import SiteMenu, { buildMenu, buildFoot } from './SiteMenu';
import './assets/styles/landing2.css';
import './assets/styles/murales.css';
import './assets/styles/descubre.css';

/* cucoarts.com/descubre-monterrey (y /en/discover-monterrey) — la puerta de entrada de "Descubre MTY" (primer pilar del menú).
   Reúne en una sola página las cuatro formas de acercarse al arte de la ciudad: tienda, artistas, arte urbano y exposiciones (con RIPPLE).
   Solo enlaza a lo que ya existe; el texto no promete nada que esas páginas no ofrezcan. Prefijo de clases: dm-. */

const TXT = {
  es: {
    label: 'Descubre MTY',
    title: 'Monterrey también se conoce por su arte',
    lede: '¿Por dónde empiezas? Ve qué hay esta semana, arma tu día por zona, sal a buscar murales o conoce a quien pinta, graba y esculpe aquí.',
    ledeCorta: 'Ve qué hay de arte en Monterrey esta semana, busca murales y conoce a artistas locales.',
    intents: ['Qué hay hoy', 'Tengo un día', 'Quiero obra'],
    today: { title: 'Hoy y este fin', all: 'Ver toda la agenda', free: 'Gratis', opens: 'Abre', last: 'Termina', until: 'Hasta', on: 'En curso', empty: 'La agenda completa está en /mty.' },
    day: { title: 'Tengo un día', hint: 'Elige una zona. Estos lugares tienen exposición vigente; confirma el horario en cada ficha.', map: 'Ver la zona en el mapa' },
    pillarsLabel: 'Personas, murales y obra',
    zonesLabel: 'Cinco zonas, una ciudad', zonesHint: 'Toca una zona: ver mapa', zonesGo: 'Ver zona en el mapa',
    artistsCredit: 'CUCO ARTS · Smuter: su Instagram',
    credits: { title: 'Créditos', zones: 'Fotografía de zonas', portraits: 'Retratos de artistas', works: 'Obra', murals: 'Murales', expo: 'Exposición', agenda: 'Exposiciones', origin: 'Origen' },
    items: [
      { k: 'Artistas', t: 'Conoce a quien lo crea', d: 'Perfiles con su historia, su técnica, su taller y dónde ver su obra. Detrás de cada pieza hay una persona.', c: 'Ver los perfiles', href: '/artistas', img: '/landing-pool/chema-09.jpg', alt: 'Obra de Chema Chapa, artista de Monterrey', col: '#EA663D' },
      { k: 'Arte urbano', t: 'Los murales de la ciudad', d: 'Recorre los murales de San Nicolás zona por zona: quién los pintó, con qué estilo y dónde encontrar su obra.', c: 'Recorrer murales', href: '/mty/arte-urbano', img: '/mty/img/murales/greometria-puente-sn-b1-2.jpg', alt: 'Mural de Greometría en San Nicolás de los Garza', col: '#067DFF' },
      { k: 'Tienda de arte', t: 'Arte original en venta', d: 'Obra original de artistas de Monterrey —pintura, grabado, ilustración y escultura— con envíos a todo México y al mundo.', c: 'Ir a la tienda', href: STORE, ext: true, img: '/landing-pool/ahedo-49.jpg', alt: 'Dragón naranja sobre una montaña nevada, obra de Ana Ahedo', col: '#F7D649' },
    ],
    ripple: { k: 'RIPPLE', t: 'Visita, descubre y suma puntos', d: 'El juego del arte local: cada exposición que visitas suma puntos para ti y para Monterrey.', c: 'Jugar RIPPLE', href: '/ripple/mty' },
    more: { t: '¿Quieres algo hecho para ti?', d: 'También conectamos tu idea con artistas locales para un mural o una obra a tu medida.', c1: 'Crear un mural', c2: 'Arte por encargo' },
  },
  en: {
    label: 'Discover MTY',
    title: 'Get to know Monterrey through its art',
    lede: 'Where do you start? See what’s on this week, plan your day by area, go looking for murals, or meet the people who paint, print and sculpt here.',
    ledeCorta: 'See what’s on in Monterrey art this week, find murals and meet local artists.',
    intents: ['What’s on', 'I have one day', 'I want art'],
    today: { title: 'Today and this weekend', all: 'See the full agenda', free: 'Free', opens: 'Opens', last: 'Ends', until: 'Until', on: 'On now', empty: 'The full agenda is at /mty.' },
    day: { title: 'I have one day', hint: 'Pick an area. These places have an exhibition on; check opening hours on each page.', map: 'See the area on the map' },
    pillarsLabel: 'People, murals and artwork',
    zonesLabel: 'Five zones, one city', zonesHint: 'Tap a zone: see map', zonesGo: 'See zone on the map',
    artistsCredit: 'CUCO ARTS · Smuter: his Instagram',
    credits: { title: 'Credits', zones: 'Zone photography', portraits: 'Artist portraits', works: 'Artwork', murals: 'Murals', expo: 'Exhibition', agenda: 'Exhibitions', origin: 'Source' },
    items: [
      { k: 'Artists', t: 'Meet the people who make it', d: 'Profiles with their story, their technique, their studio, and where to see their work. Behind every piece there is a person.', c: 'See the profiles', href: '/artistas', img: '/landing-pool/chema-09.jpg', alt: 'Artwork by Chema Chapa, a Monterrey artist', col: '#EA663D' },
      { k: 'Street art', t: 'The city’s murals', d: 'Explore the murals of San Nicolás zone by zone: who painted them, in what style, and where to find their work.', c: 'Explore murals', href: '/mty/arte-urbano', img: '/mty/img/murales/greometria-puente-sn-b1-2.jpg', alt: 'Mural by Greometría in San Nicolás de los Garza', col: '#067DFF' },
      { k: 'Art store', t: 'Original art for sale', d: 'Original work by Monterrey artists —painting, printmaking, illustration, and sculpture— shipped across Mexico and worldwide.', c: 'Go to the store', href: STORE, ext: true, img: '/landing-pool/ahedo-49.jpg', alt: 'Orange dragon on a snowy mountain, artwork by Ana Ahedo', col: '#F7D649' },
    ],
    ripple: { k: 'RIPPLE', t: 'Visit, discover, and earn points', d: 'The local art game: every exhibition you visit earns points for you and for Monterrey.', c: 'Play RIPPLE', href: '/ripple/mty' },
    more: { t: 'Want something made for you?', d: 'We also connect your idea with local artists for a mural or a custom artwork.', c1: 'Create a mural', c2: 'Custom art' },
  },
};

/* Cinco zonas culturales (clave = ruta de /mty#/zona/<clave>, color = el de artistas/datos/zonas.json). 'first' = foto con la que arranca cada cuadro; las demás rotan. */
const ZONAS = [
  { k: 'norte', area: 'Zona Norte', col: '#C7F74E', first: 'foto-faty-reyes-1' },
  { k: 'sur', area: 'Zona Sur', col: '#B7A8FF', first: 'foto-andres-tsez-2' },
  { k: 'oriente', area: 'Zona Oriente', col: '#EA663D', first: 'foto-yahel-2' },
  { k: 'centro', area: 'Zona Centro', col: '#ABCFDD', first: 'foto-palmira-del-rio-1' },
  { k: 'poniente', area: 'Zona Poniente', col: '#FFE7CF', first: 'foto-abner-fabian-2' },
].map(z => {
  const l = POOL.filter(p => p.kind === 'foto' && p.area === z.area);
  const i = l.findIndex(p => p.id === z.first);
  return { ...z, fotos: i > 0 ? [l[i], ...l.filter((_, j) => j !== i)] : l };
});
/* Imágenes que rotan en las cuatro tarjetas (se barajan en cada visita, ya en el navegador: el HTML prerenderizado solo lleva el <head>).
   Los artistas se reparten en dos grupos por orden alfabético: uno para "Tienda" (solo obra) y otro para "Artistas" (retrato, obra, retrato, obra… del MISMO artista),
   así ninguna obra se repite entre tarjetas. Murales: fotos de /mty/arte-urbano. Expo: fotos de HUSKY + exposiciones de la agenda /mty. El crédito de todo va en la sección final. */
type Shot = { src: string; es: string; en: string; who: string; pos?: string };
const porArtista = new Map<string, PoolItem[]>();
POOL.filter(p => p.kind === 'obra').forEach(p => porArtista.set(p.who, [...(porArtista.get(p.who) || []), p]));
const nombres = Array.from(porArtista.keys()).sort();
const shuffle = <T,>(a: T[]): T[] => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const obraShot = (p: PoolItem): Shot => ({ src: `/landing-pool/${p.id}.jpg`, es: p.es, en: p.en, who: p.who });
const tiendaShots = (): Shot[] => shuffle(nombres.filter((_, i) => i % 2 === 0).flatMap(n => porArtista.get(n)!.map(obraShot)));
/* retrato (copia de 400 px de su perfil) y una obra suya, juntos; se salta a quien no tenga retrato */
const artistasShots = (): Shot[] => shuffle(nombres.filter((_, i) => i % 2 === 1)).flatMap(n => {
  const slug = PERFIL_POR_NOMBRE[n];
  const obra = shuffle(porArtista.get(n)!)[0];
  const ret: Shot[] = slug ? [{ src: `/artistas/img/${slug}-perfil-400.jpg`, es: `Retrato de ${n}`, en: `Portrait of ${n}`, who: n, pos: 'center 25%' }] : [];
  return [...ret, obraShot(obra)];
});
const mural = (f: string, who: string, es: string, en: string): Shot => ({ src: `/mty/img/murales/${f}.jpg`, who, es, en });
const MURALES: Shot[] = [
  mural('greometria-puente-sn-b1-2', 'Greometría', 'Mural de Greometría en San Nicolás de los Garza', 'Mural by Greometría in San Nicolás de los Garza'),
  mural('belinda-salazar-vaquero-sn-b1-1', 'Belinda Salazar', 'Mural de Belinda Salazar en San Nicolás de los Garza', 'Mural by Belinda Salazar in San Nicolás de los Garza'),
  mural('ezkor-snap-angeles-sn-b1-1', 'Ezkor', 'Mural de Ezkor en un puente de San Nicolás de los Garza', 'Mural by Ezkor on a bridge in San Nicolás de los Garza'),
  mural('greometria-puente-sn-b1-1', 'Greometría', 'Mural de Greometría en San Nicolás de los Garza', 'Mural by Greometría in San Nicolás de los Garza'),
  mural('belinda-salazar-vaquero-sn-b1-3', 'Belinda Salazar', 'Mural de Belinda Salazar en San Nicolás de los Garza', 'Mural by Belinda Salazar in San Nicolás de los Garza'),
  mural('ezkor-snap-angeles-sn-b1-3', 'Ezkor', 'Mural de Ezkor en un puente de San Nicolás de los Garza', 'Mural by Ezkor on a bridge in San Nicolás de los Garza'),
];
const buildShots = (): Shot[][] => [artistasShots(), shuffle(MURALES), tiendaShots()];
/* /mty, /artistas y /ripple son páginas bilingües sin versión /en (da 404): se enlazan sin prefijo y toman el idioma de "cucoarts-lang". Arte urbano sí tiene /en. */
const ruta = (lang: 'es' | 'en', path: string) => (/^\/(mty(?!\/arte-urbano)|artistas|ripple)(\/|$)/.test(path) ? path : lp(lang, path));
const uniq = (a: string[]) => Array.from(new Set(a));
const emojiOf = (z: string) => z.split(' ')[0];
const nameOf = (z: string) => z.split(' ').slice(1).join(' ');

/* Insignia de RIPPLE: la misma letra de pixeles (5×7), la misma sombra naranja, el pin que cae y los anillos de la página /ripple/mty (copiado de su animación oficial,
   sin sonido). Al pulsar se ve la animación y luego navega (~420 ms; sin demora si el visitante pidió reducir movimiento). */
const GLYPHS: Record<string, number[]> = { R: [0x1E,0x11,0x11,0x1E,0x14,0x12,0x11], I: [0x0E,0x04,0x04,0x04,0x04,0x04,0x0E], P: [0x1E,0x11,0x11,0x1E,0x10,0x10,0x10], L: [0x10,0x10,0x10,0x10,0x10,0x10,0x1F], E: [0x1F,0x10,0x10,0x1E,0x10,0x10,0x1F] };
const PIN = Array.from({ length: 13 }, (_, y) => Array.from({ length: 9 }, (_, x) => (Math.hypot(x - 4, y - 4) <= 4.25 || (y >= 5 && Math.abs(x - 4) <= (12.6 - y) * 0.6)) ? 1 : 0));
function RippleBadge({ href, label }: { href: string; label: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const t0 = useRef<number | null>(null);
  const [s, setS] = useState(4);
  useEffect(() => {
    const f = () => setS(window.innerWidth < 520 ? 3 : 4);
    f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
  }, []);
  useEffect(() => {
    const c = cv.current; if (!c) return;
    const g = c.getContext('2d'); if (!g) return;
    const pad = 11 * s, W = 35 * s + 2 * pad, H = 15 * s;
    c.width = W; c.height = H;
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0, last = 0, vis = true;
    const ring = (cx: number, cy: number, rx: number, col: string, al: number) => {
      const seen = new Set<string>(), ry = Math.max(s * 1.5, rx * 0.3), q = Math.max(1, Math.round(s / 2));
      g.fillStyle = col; g.globalAlpha = al;
      for (let d = 0; d < 360; d += 1.2) { const x = Math.round((cx + rx * Math.cos(d * Math.PI / 180)) / q) * q, y = Math.round((cy + ry * Math.sin(d * Math.PI / 180)) / q) * q, k = x + ',' + y; if (seen.has(k)) continue; seen.add(k); g.fillRect(x, y, q, q); }
      g.globalAlpha = 1;
    };
    const draw = (now: number) => {
      g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
      const t = t0.current === null ? -1 : now / 1000 - t0.current, dys = [0, 0, 0, 0, 0, 0], cx = W / 2, cy = 4 * s + 3.5 * s;
      if (t >= 0) {
        if (t < 0.10) for (let i = 0; i < 6; i++) dys[i] = -2 * s * (t / 0.10);
        else for (let i = 0; i < 6; i++) { const u = t - 0.10 - Math.abs(i - 2.5) * 0.06; if (u >= 0) dys[i] = -2.6 * s * Math.exp(-u * 2.6) * Math.sin(u * 13); }
        ([[0.10, '#EA663D'], [0.22, '#067DFF'], [0.34, '#ABCFDD'], [0.46, '#067DFF']] as [number, string][]).forEach(([b, col]) => { const u = t - b; if (u >= 0 && u < 0.95) { const q = Math.floor(u / 0.05) / 19; ring(cx, cy, s * 3 + q * (W / 2 - s * 2), col, Math.max(0.12, 1 - q)); } });
        if (t < 0.34) {
          const p = Math.max(2, Math.round(s * 0.55)), dy = t < 0.04 ? -40 : t < 0.08 ? -20 : t < 0.10 ? -8 : 0;
          g.globalAlpha = t < 0.24 ? 1 : Math.max(0, 1 - (t - 0.24) / 0.10);
          for (let y = 0; y < 13; y++) for (let x = 0; x < 9; x++) {
            if (!PIN[y][x]) continue;
            const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !(PIN[y + b] && PIN[y + b][x + a]));
            g.fillStyle = edge ? '#232322' : Math.hypot(x - 4, y - 4) < 1.6 ? '#FFE7CF' : '#EA663D';
            g.fillRect(Math.round(cx - 4.5 * p + x * p), Math.round(cy + s * 1.2 - 13 * p + y * p + dy), p, p);
          }
          g.globalAlpha = 1;
        }
        if (t > 1.5) t0.current = null;
      } else if (!rm.matches) for (let i = 0; i < 6; i++) dys[i] = Math.round(Math.sin(now / 1000 * 2.4 - i * 0.85) * 1.4) * s;
      g.fillStyle = '#232322';
      'RIPPLE'.split('').forEach((ch, i) => GLYPHS[ch].forEach((b, r) => { for (let k = 0; k < 5; k++) if (b & (16 >> k)) g.fillRect(pad + i * 6 * s + k * s, 4 * s + r * s + Math.round(dys[i] / s) * s, s, s); }));
    };
    const loop = (now: number) => { if (vis && !document.hidden && now - last > 33) { last = now; draw(now); } raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; });
    io.observe(c);
    draw(performance.now());
    if (!rm.matches) raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [s]);
  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    t0.current = performance.now() / 1000 + 0.006;
    window.setTimeout(() => window.location.assign(href), 420);
  };
  return (
    <a className="dm-rbadge" href={href} onClick={go} aria-label={label} style={{ marginInline: -11 * s }}>
      <canvas ref={cv} aria-hidden="true" />
    </a>
  );
}

/* Agenda corta que arma /mty (mty/hoy.json). Si no llega, las dos secciones no se muestran y queda el enlace a /mty. */
type Ev = { id: string; t: string; te: string; l: string; lid: string; z: string; i: string; f: string | null; g: boolean; img: string | null; cat?: string; fmt?: string; fmte?: string };
/* Categorías: mismo emoji, nombre corto y color que CATS en /mty (03_data.js). 'pendiente' no lleva etiqueta. */
const CATS: Record<string, { e: string; s: string; s_en: string; c: string }> = {
  pintura: { e: '🎨', s: 'Pintura', s_en: 'Painting', c: '#FF4B1F' },
  escultura: { e: '🗿', s: 'Escultura', s_en: 'Sculpture', c: '#F7D649' },
  ceramica: { e: '🏺', s: 'Cerámica', s_en: 'Ceramics', c: '#F4A98A' },
  arquitectura: { e: '🏛️', s: 'Arquitectura', s_en: 'Architecture', c: '#5B5F49' },
  foto: { e: '📷', s: 'Foto', s_en: 'Photo', c: '#ABCFDD' },
  grafica: { e: '✒️', s: 'Gráfica', s_en: 'Graphics', c: '#B7A8FF' },
  urbano: { e: '🏙️', s: 'Urbano', s_en: 'Street art', c: '#C7F74E' },
  instalacion: { e: '🧩', s: 'Instalación', s_en: 'Installation', c: '#FFE7CF' },
  digital: { e: '🖥️', s: 'Digital', s_en: 'Digital', c: '#CDE8D8' },
  popular: { e: '🪅', s: 'Popular', s_en: 'Folk art', c: '#EA663D' },
  letras: { e: '📚', s: 'Letras', s_en: 'Letters', c: '#D8C3F5' },
  multi: { e: '🎭', s: 'Multi', s_en: 'Multi', c: '#C1C68F' },
};

/* Tarjeta de agenda: entra cuando llega a la vista (escalonada); sin IntersectionObserver se muestra de una vez. */
function EvCard({ i, children }: { i: number; children: React.ReactNode }) {
  const li = useRef<HTMLLIElement>(null);
  const [ver, setVer] = useState(false);
  useEffect(() => {
    const el = li.current; if (!el) return;
    if (!('IntersectionObserver' in window)) { setVer(true); return; }
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { setVer(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <li ref={li} className={ver ? 'dm-in' : undefined} style={{ ['--i' as string]: i % 3 }}>{children}</li>;
}
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mas = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function useAgenda() {
  const [ev, setEv] = useState<Ev[]>([]);
  useEffect(() => {
    let vivo = true;
    fetch('/mty/hoy.json').then(r => (r.ok ? r.json() : Promise.reject(r.status))).then(d => { if (vivo) setEv(d.eventos || []); }).catch(() => { /* sin agenda */ });
    return () => { vivo = false; };
  }, []);
  const d = new Date(), hoy = iso(d), domingo = iso(mas(d, (7 - d.getDay()) % 7)), semana = iso(mas(d, 7));
  const vigentes = ev.filter(e => e.i <= hoy && (e.f ? e.f >= hoy : true));
  const abren = ev.filter(e => e.i > hoy && e.i <= semana).sort((a, b) => a.i.localeCompare(b.i));
  const terminan = vigentes.filter(e => e.f && e.f <= (domingo > semana ? domingo : semana)).sort((a, b) => a.f!.localeCompare(b.f!));
  const resto = vigentes.filter(e => !terminan.includes(e)).sort((a, b) => b.i.localeCompare(a.i));
  return { hoy, destacados: [...terminan, ...abren, ...resto].slice(0, 6), vigentes };
}
const corta = (s: string, lang: 'es' | 'en') => new Date(s + 'T12:00:00').toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short' });

/* Recuadros del mosaico (los nombres son las áreas del grid): dos altos a los lados y tres bajos al centro.
   Las zonas cambian de recuadro al azar en cada visita y cada pocos segundos, para ver las fotos de cada lugar en distintos tamaños. */
const RECUADROS = ['poniente', 'oriente', 'norte', 'centro', 'sur'];   // los dos primeros son los altos
function reparto(prev?: string[]): string[] {
  for (let n = 0; n < 40; n++) {
    const r = shuffle(RECUADROS);
    // cada cambio trae dos zonas nuevas a los recuadros altos
    if (!prev || r.every((slot, i) => !(RECUADROS.indexOf(slot) < 2 && RECUADROS.indexOf(prev[i]) < 2))) return r;
  }
  return shuffle(RECUADROS);
}
function useMosaico() {
  const [orden, setOrden] = useState<string[]>(() => reparto());
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // queda el reparto al azar de la visita, sin moverse
    let visible = true;
    const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    const id = window.setInterval(() => {
      const el = ref.current;
      if (!el || !visible || document.hidden || document.querySelector('.cl-menu.is-open') || el.matches(':hover, :focus-within')) return;   // no se mueve si alguien va a tocarlo
      const cambia = () => setOrden(o => reparto(o));
      const doc = document as unknown as { startViewTransition?: (f: () => void) => unknown };
      if (doc.startViewTransition) doc.startViewTransition(() => flushSync(cambia)); else cambia();
    }, 7000);
    return () => { window.clearInterval(id); io.disconnect(); };
  }, []);
  return { orden, ref };
}

export default function Descubre() {
  const [lang, setLang] = useLang();
  const [theme, toggleTheme] = useTheme();
  const c = COPY[lang];
  const t = TXT[lang];
  const dark = theme === 'dark';
  const agenda = useAgenda();
  const mosaico = useMosaico();
  const zonasDia = ZONAS.map((z, zi) => ({ ...z, zi, ev: agenda.vigentes.filter(e => e.z === z.k) })).filter(z => z.ev.length);
  const [zonaSel, setZonaSel] = useState('');
  const zona = zonasDia.find(z => z.k === zonaSel) || zonasDia[0];
  const lugares = zona ? Array.from(new Map(zona.ev.slice().sort((a, b) => b.i.localeCompare(a.i)).map(e => [e.lid, e])).values()).slice(0, 4) : [];
  const estado = (e: Ev) => (e.i > agenda.hoy ? `${t.today.opens} ${corta(e.i, lang)}` : e.f ? `${t.today.until} ${corta(e.f, lang)}` : t.today.on);
  const [shots] = useState<Shot[][]>(buildShots);   // se baraja una vez por visita, antes del primer render

  useEffect(() => {
    document.documentElement.setAttribute('data-page', 'landing');
    return () => document.documentElement.removeAttribute('data-page');
  }, []);
  useEffect(() => applySeo('descubre', lang), [lang]);

  return (
    <div className="cl mp dm">
      <header className="cl-top cl-in">
        <a className="cl-logo" href={lp(lang, '/')}><span className="cl-sr">CUCO ARTS</span></a>
        <div className="cl-tools">
          <button type="button" className="cl-pill" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} aria-label={c.langBtn.label} title={c.langBtn.label}>
            {Icon.globe}<span>{c.langBtn.short}</span>
          </button>
          <button type="button" className="cl-pill" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? c.theme.toLight : c.theme.toDark}>
            {dark ? Icon.sun : Icon.moon}<span className="cl-hide-s">{dark ? c.theme.toLight : c.theme.toDark}</span>
          </button>
          <SiteMenu lang={lang} items={buildMenu(lang, c, 'descubre')} foot={buildFoot(lang)} />
        </div>
      </header>

      <section className="cl-band dm-intro">
        <div className="cl-in dm-hero">
          <div className="dm-head">
            <span className="cl-label">{t.label}</span>
            <h1>{t.title}</h1>
          </div>
          {/* La ciudad de entrada: cinco fotos colocadas como en el mapa (poniente · norte, centro, sur · oriente); cada una abre su zona. */}
          <div className="dm-city">
            <ul className="dm-zgrid" ref={mosaico.ref}>
              {ZONAS.map((z, zi) => (
                <li key={z.k} style={{ ['--c' as string]: z.col, ['--i' as string]: zi, gridArea: mosaico.orden[zi], viewTransitionName: 'dm-z-' + z.k } as React.CSSProperties}>
                  <a className="dm-zt" href={ruta(lang, '/mty') + '#/zona/' + z.k}>
                    <span className="dm-zchip"><i aria-hidden="true">{emojiOf(c.about.zones[zi])}</i>{nameOf(c.about.zones[zi])}</span>
                    <Cycler<PoolItem> items={z.fotos} offset={zi * 1100} ms={5200} src={p => `/landing-pool/${p.id}.jpg`}
                      render={p => (
                        <span className="dm-zpic">
                          <img src={`/landing-pool/${p.id}.jpg`} width={p.w} height={p.h} alt={lang === 'en' ? p.en : p.es} decoding="async" />
                        </span>
                      )} />
                  </a>
                </li>
              ))}
            </ul>
            <p className="dm-zh"><b>{t.zonesLabel}</b><span>{t.zonesHint}</span></p>
          </div>
          <p className="cl-lede"><span className="dm-l-largo">{t.lede}</span><span className="dm-l-corto">{t.ledeCorta}</span></p>
          <nav className="dm-intents" aria-label={t.label}>
            {['#hoy', '#dia', STORE].map((h, i) => <a key={h} href={h} style={{ ['--i' as string]: i }}><span className="dm-stk" aria-hidden="true">{['🗓️', '🗺️', '🖼️'][i]}</span><span>{t.intents[i]}</span></a>)}
          </nav>
        </div>
      </section>

      <section id="hoy" className="cl-band dm-sec" aria-label={t.today.title}>
        <div className="cl-in">
          <div className="dm-shead"><h2>{t.today.title}</h2></div>
          {agenda.destacados.length > 0 && (
            <ul className="dm-evs">
              {agenda.destacados.map((e, n) => {
                const cat = e.cat ? CATS[e.cat] : undefined;
                const tipo = lang === 'en' ? e.fmte : e.fmt;
                return (
                  <EvCard key={e.id} i={n}>
                    <a className="dm-ev" href={'/mty#/evento/' + e.id} style={{ ['--c' as string]: cat ? cat.c : '#F7D649' }}>
                      <span className="dm-evimg">{e.img && <img src={e.img} alt="" loading="lazy" decoding="async" />}</span>
                      <span className="dm-evt">
                        {cat && <span className={'dm-cat' + (e.cat === 'arquitectura' ? ' dm-cat-d' : '')}><i aria-hidden="true">{cat.e}</i>{lang === 'en' ? cat.s_en : cat.s}</span>}
                        <b>{lang === 'en' ? e.te : e.t}</b>
                        {tipo && <span className="dm-tipo">{tipo}</span>}
                        <span className="dm-lug">{e.l}</span>
                        <span className="dm-evk">{estado(e)}{e.g && <b>{t.today.free}</b>}</span>
                      </span>
                    </a>
                  </EvCard>
                );
              })}
            </ul>
          )}
          <a className="dm-cta" href="/mty"><span aria-hidden="true">🗓️</span>{t.today.all} <i aria-hidden="true">→</i></a>
        </div>
      </section>

      <section id="dia" className="cl-band dm-sec" aria-label={t.day.title}>
        <div className="cl-in">
          <div className="dm-shead"><h2>{t.day.title}</h2></div>
          {zona ? (
            <>
              <p className="dm-hint">{t.day.hint}</p>
              <div className="dm-zpick">
                {zonasDia.map(z => (
                  <button key={z.k} type="button" aria-pressed={z.k === zona.k} style={{ ['--c' as string]: z.col }} onClick={() => setZonaSel(z.k)}><i aria-hidden="true">{emojiOf(c.about.zones[z.zi])}</i>{nameOf(c.about.zones[z.zi])}</button>
                ))}
              </div>
              <ol className="dm-plan">
                {lugares.map(e => (
                  <li key={e.lid}><a href={'/mty#/evento/' + e.id}><b>{e.l}</b><span>{lang === 'en' ? e.te : e.t} · {estado(e)}</span></a></li>
                ))}
              </ol>
              <a className="dm-cta" href={'/mty#/zona/' + zona.k}><span aria-hidden="true">📍</span>{t.day.map} <i aria-hidden="true">→</i></a>
            </>
          ) : <p className="dm-hint">{t.today.empty}</p>}
        </div>
      </section>

      <section className="cl-band dm-pillars" aria-label={t.pillarsLabel}>
        <div className="cl-in">
          <div className="dm-grid">
            {t.items.map((it, ix) => (
              <a key={it.k} className="dm-card" href={it.ext ? it.href : ruta(lang, it.href)} style={{ ['--c' as string]: it.col }} {...(it.ext ? { rel: 'noopener' } : {})}>
                <span className="dm-img">
                  <Cycler<Shot> items={shots[ix]} offset={ix * 1300} ms={6200} src={s => s.src}
                    render={s => <img src={s.src} alt={lang === 'en' ? s.en : s.es} loading="lazy" decoding="async"{...(s.pos ? { style: { objectPosition: s.pos } } : {})} />} />
                </span>
                <span className="dm-body">
                  <span className="dm-k">{it.k}</span>
                  <h2>{it.t}</h2>
                  <span className="dm-d">{it.d}</span>
                  <span className="dm-cta"><span aria-hidden="true">{['👋', '🎨', '🛍️'][ix]}</span>{it.c} <i aria-hidden="true">→</i></span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="cl-band dm-more">
        <div className="cl-in">
          <h2>{t.more.t}</h2>
          <p className="mp-lead">{t.more.d}</p>
          <div className="cl-actions">
            <a className="cl-fun" href={lp(lang, '/murales')}><span>{t.more.c1}</span><i aria-hidden="true">→</i></a>
            <a className="cl-textlink" href={lp(lang, '/arte-por-encargo')}>{t.more.c2} →</a>
          </div>
        </div>
      </section>

      <section className="cl-band dm-fold">
        <div className="cl-in">
          <details>
            <summary>RIPPLE · {t.ripple.t}</summary>
          <div className="dm-ripple">
            <RippleBadge href={ruta(lang, t.ripple.href)} label={t.ripple.c} />
            <div className="dm-rtxt">
              <b>{t.ripple.t}</b>
              <span>{t.ripple.d}</span>
              <a className="dm-go" href={ruta(lang, t.ripple.href)}>{t.ripple.c} <i aria-hidden="true">→</i></a>
            </div>
          </div>
          </details>
          <details className="dm-credits">
            <summary>{t.credits.title}</summary>
          <p>{t.credits.zones}: {uniq(ZONAS.flatMap(z => z.fotos.map(p => p.who))).join(', ')}</p>
          <p>{t.credits.portraits}: {t.artistsCredit}</p>
          <p>{t.credits.works}: {nombres.join(', ')}</p>
          <p>{t.credits.murals}: {uniq(MURALES.map(s => s.who)).join(', ')}</p>
          <p>{t.credits.agenda}: {t.credits.origin}: CUCO ARTS</p>
          </details>
        </div>
      </section>
    </div>
  );
}

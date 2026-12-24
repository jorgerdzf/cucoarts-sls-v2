import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Lang } from './copy';
import { lp } from './lang';
import { chooseRound, Round } from './menuPreviews';
import './assets/styles/menu.css';

/* Menú del sitio como recorrido curatorial en 6 pilares: Descubre MTY → Artistas → Catálogo → Eventos y expos → Proyectos → RIPPLE.
   Un solo botón "Menú" abre una capa a pantalla completa (círculo desde el botón, enlaces uno por uno, icono → ✕).
   Cabecera: logo · selector de ciudad · cerrar. Escritorio: al pasar sobre un pilar con tarjeta, se muestra a la derecha.
   Es el mismo menú en la portada, /murales, /arte-por-encargo y /husky, y debe coincidir con MTY_PROTOTIPO/src/sitemenu.js (/mty). */

const STORE = 'https://store.cucoarts.com';
const TXT = {
  es: {
    menu: 'Menú', close: 'Cerrar menú', here: 'estás aquí', label: 'Menú principal', city: 'Ciudad', cityMore: 'Más ciudades pronto', g1: 'En Monterrey', g2: 'Llévate o pide',
    sell: '¿Eres artista? Vende tu obra', ripple: 'RIPPLE · juega y suma puntos', connect: 'Escríbenos', about: 'Nosotros', copy: 'Copiar enlace', copied: '¡Enlace copiado!', top: 'Arriba', topLabel: 'Volver al menú superior',
    i1: 'Hoy', s1: 'Exposiciones y eventos vigentes', i2: 'Mapa y zonas', s2: 'Encuentra arte por zona', i3: 'Artistas', s3: 'Quiénes son y cómo trabajan',
    i4: 'Arte en la calle', s4: 'Murales alrededor de la ciudad', i5: 'Guía de la ciudad', s5: 'Por dónde empezar', i6: 'Comprar obra', s6: 'Obra original y ediciones',
    i7: 'Encargar', s7: 'Murales, obra por encargo y cotizador',
      v: {
        today: { k: 'Agenda', t: 'Qué ver en Monterrey', d: 'Exposiciones y eventos de arte vigentes, con fecha y lugar.', c: 'Ver agenda', cr: 'Foto: Rob' },
        map: { k: 'Mapa', t: 'Arte por zona', d: 'Elige una zona de la ciudad y mira qué espacios de arte hay en ella.', c: 'Abrir mapa', cr: 'Foto: Andrés Tsez' },
        artists: { k: 'Artistas', t: 'Conoce a quien lo crea', d: 'Su historia, su técnica, su taller y dónde ver su obra.', c: 'Ver perfiles', cr: 'Mina Martins en su taller' },
        street: { k: 'Arte urbano', t: 'Murales de la ciudad', d: 'Los primeros murales registrados: quién los pintó, con qué estilo y dónde están.', c: 'Recorrer murales', cr: 'Mural: Greometría · Foto: @xnl.artecalle' },
        guide: { k: 'Guía', t: '¿No sabes por dónde empezar?', d: 'Qué hay esta semana, un día por zona, murales y artistas en un solo lugar.', c: 'Ver la guía', cr: 'Foto: Palmira del Río' },
        buy: { k: 'Tienda', t: 'Llévate arte de aquí', d: 'Obra original y ediciones de artistas de Monterrey.', c: 'Ir a la tienda', cr: 'Obra: Ana Ahedo' },
        order: { k: 'Por encargo', t: 'Tu idea, hecha por un artista', d: 'Un mural o una obra a tu medida: cuéntanos qué quieres y cotiza.', c: 'Empezar', cr: 'Mural: Eliezer Blanco' },
      },
  },
  en: {
    menu: 'Menu', close: 'Close menu', here: 'you are here', label: 'Main menu', city: 'City', cityMore: 'More cities soon', g1: 'In Monterrey', g2: 'Take it home or commission',
    sell: 'Are you an artist? Sell your art', ripple: 'RIPPLE · play and earn points', connect: 'Write to us', about: 'About us', copy: 'Copy link', copied: 'Link copied!', top: 'Top', topLabel: 'Back to the top menu',
    i1: 'Today', s1: 'Current shows and events', i2: 'Map and zones', s2: 'Find art by area', i3: 'Artists', s3: 'Who they are and how they work',
    i4: 'Street art', s4: 'Murals around the city', i5: 'City guide', s5: 'Where to start', i6: 'Buy art', s6: 'Original work and editions',
    i7: 'Commission', s7: 'Murals, custom work and quotes',
      v: {
        today: { k: 'Agenda', t: 'What to see in Monterrey', d: 'Current art shows and events, with dates and venue.', c: 'See the agenda', cr: 'Photo: Rob' },
        map: { k: 'Map', t: 'Art by area', d: 'Pick a part of the city and see which art spaces are there.', c: 'Open the map', cr: 'Photo: Andrés Tsez' },
        artists: { k: 'Artists', t: 'Meet the people who make it', d: 'Their story, their technique, their studio and where to see their work.', c: 'See the profiles', cr: 'Mina Martins in her studio' },
        street: { k: 'Street art', t: 'Murals of the city', d: 'The first murals on record: who painted them, in what style and where they are.', c: 'Explore murals', cr: 'Mural: Greometría · Foto: @xnl.artecalle' },
        guide: { k: 'Guide', t: 'Not sure where to start?', d: 'This week, a day by area, murals and artists in one place.', c: 'Open the guide', cr: 'Photo: Palmira del Río' },
        buy: { k: 'Store', t: 'Take local art home', d: 'Original work and editions by Monterrey artists.', c: 'Go to the store', cr: 'Artwork: Ana Ahedo' },
        order: { k: 'Commission', t: 'Your idea, made by an artist', d: 'A mural or a custom piece: tell us what you want and get a quote.', c: 'Get started', cr: 'Mural: Eliezer Blanco' },
      },
  },
};

export type MenuPreview = { img: string; pos?: string; href?: string; k: string; t: string; d: string; c: string; cr: string };
export type MenuItem = { group?: string; id: string; label: string; sub?: string; href?: string; onClick?: () => void; badge?: string; current?: boolean; external?: boolean; prev?: MenuPreview };
export type MenuPage = 'home' | 'murales' | 'arte' | 'husky' | 'descubre';
export type MenuFoot = { sellHref: string; onSell?: () => void; quoteHref: string; onQuote?: () => void };

/* Imagen de cada entrada: solo fotos y obra propias o acreditadas que ya están en el sitio y no caducan (nada de carteles). */
const IMG: Record<string, { img: string }> = {
  today: { img: '/landing-pool/foto-rob-5.jpg' },
  map: { img: '/landing-pool/foto-andres-tsez-2.jpg' },
  artists: { img: '/artistas/img/min-taller.jpg' },
  street: { img: '/mty/img/murales/greometria-puente-sn-b1-2-m.jpg' },
  guide: { img: '/landing-pool/foto-palmira-del-rio-1.jpg' },
  buy: { img: '/landing-pool/ahedo-49.jpg' },
  order: { img: '/murales/full/cuco-eliezer-1.jpg' },
};

/* Celular y tableta: un icono de línea fijo por entrada en lugar de imagen (se ve igual en iOS y Android). Mismos trazos que sitemenu.js. */
const ICON: Record<string, string> = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  map: '<path d="M12 21.5s-7-6.1-7-11.7a7 7 0 0 1 14 0c0 5.6-7 11.7-7 11.7z"/><circle cx="12" cy="9.8" r="2.5"/>',
  artists: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.2-1.1-1.4-1.1-2.5 0-.9.8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3z"/><path d="M7.5 12h.01M9 8h.01M13 6.8h.01M16.8 9h.01"/>',
  street: '<rect x="6" y="10" width="9" height="11" rx="2"/><path d="M8.5 10V6.5h4V10M10.5 6.5v-3M6 14.5h9M16.500 4.500h.01M19.500 3h.01M19.500 6.500h.01M17 8.500h.01"/>',
  guide: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.200l-2.100 5.500-5.500 2.100 2.100-5.500z"/>',
  buy: '<path d="M5 8h14l-1 13H6zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>',
  order: '<path d="M4 20l1-4.500L16 4.500 19.500 8 8.500 19zM13.500 7l3.500 3.500"/>',
};
const WIDE = '(min-width: 960px)';   // desde aquí hay tarjetas de vista previa

/** Las entradas del menú (las mismas en todas las páginas), en dos grupos por intención. */
export function buildMenu(lang: Lang, _c: Copy, page: MenuPage): MenuItem[] {
  const t = TXT[lang];
  const list: MenuItem[] = [
    { id: 'today', group: t.g1, label: t.i1, sub: t.s1, href: '/mty' },
    { id: 'map', label: t.i2, sub: t.s2, href: '/mty#mapa' },
    { id: 'artists', label: t.i3, sub: t.s3, href: '/artistas' },
    { id: 'street', label: t.i4, sub: t.s4, href: lp(lang, '/mty/arte-urbano') },
    { id: 'guide', label: t.i5, sub: t.s5, href: lp(lang, '/descubre-monterrey'), current: page === 'descubre' },
    { id: 'buy', group: t.g2, label: t.i6, sub: t.s6, href: STORE, external: true },
    { id: 'order', label: t.i7, sub: t.s7, href: lp(lang, '/murales'), current: page === 'murales' || page === 'arte' },
  ];
  return list.map(it => ({ ...it, prev: { ...IMG[it.id], ...t.v[it.id as keyof typeof t.v] } }));
}

/** Enlaces del pie: "¿Eres artista?" y "Cotizador rápido" (en la portada abren sus paneles; en el resto llevan a la portada / a /murales). */
export function buildFoot(lang: Lang, h?: { onQuote?: () => void; onSell?: () => void }): MenuFoot {
  return { sellHref: lp(lang, '/') + '#vende', onSell: h?.onSell, quoteHref: lp(lang, '/murales'), onQuote: h?.onQuote };
}

export default function SiteMenu({ lang, items, foot, prefs }: { lang: Lang; items: MenuItem[]; foot: MenuFoot; prefs?: (tab: number) => React.ReactNode }) {
  const t = TXT[lang];
  const [open, setOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [ready, setReady] = useState(false);   // true cuando terminó la animación de entrada: antes, el cursor no activa las filas que se mueven debajo de él
  const current = items.find(i => i.current)?.id || 'today';
  const [active, setActive] = useState(current);
  const [seen, setSeen] = useState(false);   // las imágenes no se piden hasta que el menú se abre por primera vez
  const [copied, setCopied] = useState(false);
  const [round, setRound] = useState<Round | null>(null);   // opciones de esta apertura; null = eligiendo
  const roundN = useRef(0);
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const toggle = useCallback(() => {
    setOpen(o => {
      if (!o && btn.current && panel.current) {
        // el círculo de apertura nace en el centro del botón
        const r = btn.current.getBoundingClientRect();
        panel.current.style.setProperty('--ox', `${r.left + r.width / 2}px`);
        panel.current.style.setProperty('--oy', `${r.top + r.height / 2}px`);
      }
      return !o;
    });
    setSeen(true);
    setActive(current);
  }, [current]);

  useEffect(() => {
    const mq = window.matchMedia(WIDE), on = () => setWide(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  // cada apertura elige otra combinación de vistas previas (solo en escritorio: en celular no se descarga nada)
  useEffect(() => {
    if (!open || !wide) return;
    const n = ++roundN.current;
    setRound(null);
    chooseRound().then(r => { if (n === roundN.current) setRound(r); });
  }, [open, wide]);
  // la vista de una entrada: la opción elegida o, si no hay, la fija
  const view = (it: MenuItem): MenuPreview | undefined => {
    if (!it.prev || !round) return undefined;
    const o = round[it.id];
    return o ? { img: o.img, pos: o.pos, href: (lang === 'en' && o.hrefEn) || o.href, ...o[lang] } : it.prev;
  };
  const close = useCallback(() => { setOpen(false); btn.current?.focus(); }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', key);
    const f = window.setTimeout(() => panel.current?.focus({ preventScroll: true }), 120);
    const r = window.setTimeout(() => setReady(true), 1000);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', key); window.clearTimeout(f); window.clearTimeout(r); setReady(false); };
  }, [open, close]);

  // botón flotante para volver al menú superior: aparece al bajar un poco y se queda a la mano mientras se navega
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 480);   // React ignora el cambio si el valor no cambió
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // al cambiar la orientación el círculo de apertura ya no importa: se cierra para evitar estados raros
  useEffect(() => {
    const onResize = () => setOpen(false);
    window.addEventListener('orientationchange', onResize);
    return () => window.removeEventListener('orientationchange', onResize);
  }, []);

  const pick = (it: { onClick?: () => void; href?: string }) => (e: React.MouseEvent) => {
    const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
    gtag?.('event', 'menu_click', { destino: it.href, origen: window.location.pathname });
    if (it.onClick) { e.preventDefault(); it.onClick(); }
    setOpen(false);
  };
  const copyLink = async () => {
    const link = window.location.origin + window.location.pathname;
    try { await navigator.clipboard.writeText(link); } catch { /* sin permiso del portapapeles: no pasa nada */ }
    setCopied(true); window.setTimeout(() => setCopied(false), 1800);
  };
  const tab = open ? 0 : -1;

  return (
    <>
      <button ref={btn} type="button" className={`cl-menubtn${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls="site-menu" onClick={toggle}>
        <span className="cl-menuicon" aria-hidden="true"><i /><i /><i /></span>
        <span className="cl-menutxt">{open ? t.close : t.menu}</span>
      </button>
      <div ref={panel} id="site-menu" className={`cl-menu${open ? ' is-open' : ''}${ready ? ' is-ready' : ''}${open && !round ? ' is-wait' : ''}`} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t.label} aria-hidden={!open}>
        <div className="cl-menu-in">
          <div className="cl-menu-top">
            <span className="cl-menu-logo" aria-hidden="true" />
            <span className="cl-city-w">
              <span className="cl-city is-static" role="img" aria-label="Monterrey">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>
                <span aria-hidden="true">MTY</span>
              </span>
            </span>
            {prefs && <div className="cl-menu-prefs">{prefs(tab)}</div>}
            <button type="button" className="cl-menu-x" onClick={close} tabIndex={tab} aria-label={t.close}><span aria-hidden="true">✕</span></button>
          </div>
          <div className="cl-menu-body">
            <ol className="cl-menu-list">
              {items.map((it, i) => (
                <React.Fragment key={it.id}>
                {it.group && <li className="cl-group" role="presentation">{it.group}</li>}
                <li style={{ ['--i' as string]: i } as React.CSSProperties}>
                  <a className={`cl-mi${it.current ? ' is-current' : ''}`} href={it.href} onClick={pick(it)} tabIndex={tab} onMouseEnter={() => setActive(it.id)} onFocus={() => setActive(it.id)}
                    {...(it.external ? { rel: 'noopener' } : {})} {...(it.current ? { 'aria-current': 'page' as const, title: t.here } : {})}>
                    <span className="cl-mi-n">{it.current ? '●' : String(i + 1).padStart(2, '0')}</span>
                    <span className="cl-mi-tx"><span className="cl-mi-t">{it.label}</span>{it.sub && <span className="cl-mi-s">{it.sub}</span>}</span>
                    {ICON[it.id] && <span className="cl-mi-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICON[it.id] }} /></span>}
                    {it.badge && <span className="cl-live cl-mi-b">{it.badge}</span>}
                    <span className="cl-mi-go" aria-hidden="true">{it.external ? '↗' : '→'}</span>
                  </a>
                </li>
                </React.Fragment>
              ))}
            </ol>
            <div className="cl-menu-side" aria-hidden="true">
              {items.filter(i => i.prev).map(it => {
                const v = view(it) || it.prev!;
                const href = v.href || it.href;
                const pic = seen && view(it) ? v.img : '';
                return (
                  <a key={it.id} className={`cl-card${it.id === active ? ' is-on' : ''}`} href={href} tabIndex={-1} onClick={pick({ href })} {...(it.external ? { rel: 'noopener' } : {})}>
                    <span key={v.img} className="cl-card-img">{pic && <img src={pic} style={{ objectPosition: v.pos }} alt="" loading="lazy" decoding="async" onError={e => { const im = e.currentTarget; im.parentElement?.classList.add('is-empty'); im.style.display = 'none'; }} />}<span className="cl-card-cr">{v.cr}</span></span>
                    <span className="cl-card-b"><span className="cl-card-k">{v.k}</span><span className="cl-card-t">{v.t}</span><span className="cl-card-d">{v.d}</span><span className="cl-card-c">{v.c} →</span></span>
                  </a>
                );
              })}
            </div>
          </div>
          <div className="cl-menu-foot">
            <div className="cl-foot-main">
              <a href={foot.sellHref} tabIndex={tab} onClick={pick({ onClick: foot.onSell })}>{t.sell} →</a>
              <a href="/ripple/mty" tabIndex={tab} onClick={pick({ href: '/ripple/mty' })}>{t.ripple} →</a>
            </div>
            <div className="cl-foot-sub">
              <a href="/nosotros" tabIndex={tab}>{t.about}</a>
              <span>{t.connect}</span>
              <a href="mailto:hello@cucoarts.com" tabIndex={tab}>hello@cucoarts.com</a>
              <a href="https://www.instagram.com/cucoarts/" target="_blank" rel="noopener noreferrer" tabIndex={tab}>Instagram ↗</a>
              <button type="button" className="cl-copy" aria-live="polite" tabIndex={tab} onClick={copyLink}>{copied ? t.copied : t.copy}</button>
            </div>
          </div>
        </div>
      </div>
      <button type="button" className={`cl-fab${showTop && !open ? ' is-on' : ''}`} aria-label={t.topLabel} tabIndex={showTop && !open ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>
        <span aria-hidden="true">↑</span><b>{t.top}</b>
      </button>
    </>
  );
}

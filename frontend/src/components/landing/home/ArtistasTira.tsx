import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lang } from '../copy';
import { HOME } from './homeCopy';
import { Artista, ZonasJson } from './useJson';

/* Carrusel de artistas: tarjetas con la foto primero, sombra y punto con el color de la ZONA, zona + disciplina juntas y un «ver» discreto.
   Se desliza con el dedo (scroll-snap), con el teclado (la tira recibe foco), arrastrando con el mouse, con la rueda del mouse encima
   (rueda hacia arriba = avanza a la derecha, hacia abajo = regresa) y con flechas translúcidas que se aclaran al acercar el cursor.
   Al llegar a un extremo la rueda deja pasar el scroll de la página. La siguiente tarjeta siempre asoma. */

const TAG_EN: Record<string, string> = { 'Pintura': 'Painting', 'Ilustración': 'Illustration', 'Grabado': 'Printmaking', 'Serigrafía': 'Screen print', 'Escultura': 'Sculpture', 'Dibujo': 'Drawing' };
const shuffle = <T,>(a: T[]): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [b[i], b[k]] = [b[k], b[i]]; } return b; };

export default function ArtistasTira({ lang, artistas, zonas }: { lang: Lang; artistas: Artista[]; zonas: ZonasJson | null }) {
  const t = HOME[lang].artists;
  const zl = HOME[lang].zones.list;
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const list = useMemo(() => shuffle(artistas), [artistas]);   // orden distinto en cada visita: nadie queda siempre al final

  const zoneOf = (a: Artista) => {
    const name = a.zonas && a.zonas[0];
    if (!name || !zonas) return null;
    const k = Object.keys(zonas.zonas).find(key => zonas.zonas[key].n === name);
    return k ? { name: (zl[k] || name).replace(/^\S+\s/, ''), color: zonas.zonas[k].color } : null;
  };

  const measure = useCallback(() => {
    const el = track.current; if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);
  useEffect(() => { measure(); window.addEventListener('resize', measure); return () => window.removeEventListener('resize', measure); }, [measure, list]);

  /* Rueda del mouse sobre la tira: arriba → derecha, abajo → izquierda. Listener no pasivo para poder frenar el scroll de la página,
     pero solo mientras la tira aún puede moverse en esa dirección. El snap se apaga un momento para que el desplazamiento sea fluido. */
  useEffect(() => {
    const el = track.current; if (!el) return;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;                                   // zoom del navegador
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY;   // horizontal nativo (trackpad) se respeta tal cual
      if (!dx) return;
      const max = el.scrollWidth - el.clientWidth;
      if ((dx > 0 && el.scrollLeft >= max - 1) || (dx < 0 && el.scrollLeft <= 0)) return;   // extremo: la página sigue su camino
      e.preventDefault();
      el.classList.add('pt-wheeling');
      el.scrollLeft += dx * (e.deltaMode === 1 ? 32 : 1);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => el.classList.remove('pt-wheeling'), 140);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); window.clearTimeout(timer); };
  }, []);

  /* Arrastrar con el mouse (el dedo ya desliza solo). Un arrastre real no abre la tarjeta donde se suelta. */
  const drag = useRef({ on: false, moved: false, x: 0, left: 0 });
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = track.current; if (!el) return;
    drag.current = { on: true, moved: false, x: e.clientX, left: el.scrollLeft };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current, el = track.current; if (!d.on || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) { d.moved = true; el.classList.add('pt-dragging'); }
    if (d.moved) el.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    const el = track.current; if (!drag.current.on) return;
    drag.current.on = false;
    if (drag.current.moved && el) {
      el.classList.remove('pt-dragging');
      const left = el.scrollLeft;   // al quitar la clase vuelve el snap y asienta en la tarjeta más cercana
      el.scrollTo({ left, behavior: 'auto' });
    }
  };
  const onClickCapture = (e: React.MouseEvent) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; } };

  const go = (dir: 1 | -1) => {
    const el = track.current; if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section id="artistas" className="pt-band pt-artists" aria-labelledby="pt-artists-h">
      <div className="cl-in">
        <header className="pt-head">
          <span className="cl-label">{t.label}</span>
          <h2 id="pt-artists-h">{t.title}</h2>
          <p>{t.line}</p>
        </header>
      </div>
      <div className="pt-car">
        <button type="button" className="pt-arrow pt-prev" onClick={() => go(-1)} aria-label={t.prev} disabled={edge.start}><span aria-hidden="true">←</span></button>
        <div className="pt-track" ref={track} onScroll={measure} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={endDrag} onClickCapture={onClickCapture} role="region" aria-label={t.region} tabIndex={0}>
          {list.map(a => {
            const z = zoneOf(a);
            const tag = a.tags && a.tags[0] ? (lang === 'en' ? TAG_EN[a.tags[0]] || a.tags[0] : a.tags[0]) : '';
            return (
              <a key={a.slug} className="pt-card" href={`${a.url}?ref=portada`} style={z ? ({ '--z': z.color } as React.CSSProperties) : undefined}>
                <span className="pt-photo">
                  {a.foto_mini && <img src={a.foto_mini} width={400} height={400} alt={`${t.portrait} ${a.nombre}`} loading="lazy" decoding="async" />}
                  <i className="pt-see" aria-hidden="true">{t.see} →</i>
                </span>
                <span className="pt-meta">
                  <b>{a.nombre}</b>
                  {(z || tag) && (
                    <small>
                      {z && <span className="pt-zone"><i className="pt-zdot" aria-hidden="true" />{z.name}</span>}
                      {tag && <span className="pt-tag">{tag}</span>}
                    </small>
                  )}
                </span>
              </a>
            );
          })}
          <a className="pt-card pt-all" href="/artistas?ref=portada">
            <span className="pt-allin"><b>{t.all}</b><small>{t.allLine}</small><i aria-hidden="true">→</i></span>
          </a>
        </div>
        <button type="button" className="pt-arrow pt-next" onClick={() => go(1)} aria-label={t.next} disabled={edge.end}><span aria-hidden="true">→</span></button>
      </div>
    </section>
  );
}

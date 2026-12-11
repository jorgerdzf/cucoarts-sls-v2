import React from 'react';
import { Lang } from '../copy';
import { lp } from '../lang';
import { HOME } from './homeCopy';

/* Pilares del sitio: cuatro grandes (imagen primero) y dos secundarios en una línea. Cada tarjeta entera es un enlace;
   la de encargos trae un segundo enlace (murales) por encima. Color de categoría: Artistas azul, Agenda amarillo (/mty), Tienda naranja, Encargos violeta. */

export type Img = { src: string; w: number; h: number; alt: string; credit?: string };

function Pillar({ cls, emoji, t, p, cta, href, external, img, onClick, extra }: {
  cls: string; emoji: string; t: string; p: string; cta: string; href: string; external?: boolean; img?: Img | null; onClick?: (e: React.MouseEvent) => void; extra?: React.ReactNode;
}) {
  return (
    <li className={`pt-pillar ${cls}`}>
      {img && (
        <div className="pt-pimg">
          <img src={img.src} width={img.w} height={img.h} alt={img.alt} loading="lazy" decoding="async" />
          {img.credit && <small className="pt-credit">{img.credit}</small>}
        </div>
      )}
      <div className="pt-ptext">
        <span className="pt-emoji" aria-hidden="true">{emoji}</span>
        <h3><a className="pt-plink" href={href} onClick={onClick} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{t}</a></h3>
        <p>{p}</p>
        <span className="pt-pcta" aria-hidden="true">{cta} →</span>
        {extra}
      </div>
    </li>
  );
}

export default function Pilares({ lang, store, imgs, onQuote }: { lang: Lang; store: string; imgs: { artists?: Img | null; agenda?: Img | null; store?: Img | null; commission?: Img | null }; onQuote: () => void }) {
  const t = HOME[lang].pillars;
  const q = (path: string) => `${path}${path.includes('?') ? '&' : '?'}ref=portada`;
  return (
    <section id="acciones" className="pt-band pt-pillars" aria-labelledby="pt-pillars-h">
      <div className="cl-in">
        <header className="pt-head">
          <span className="cl-label">{t.label}</span>
          <h2 id="pt-pillars-h">{t.title}</h2>
        </header>
        <ul className="pt-pgrid">
          <Pillar cls="pt-p-artists" emoji="🎨" t={t.artists.t} p={t.artists.p} cta={t.artists.c} href={q('/artistas')} img={imgs.artists} />
          <Pillar cls="pt-p-agenda" emoji="🗓️" t={t.agenda.t} p={t.agenda.p} cta={t.agenda.c} href={q('/mty')} img={imgs.agenda} />
          <Pillar cls="pt-p-store" emoji="🛍️" t={t.store.t} p={t.store.p} cta={t.store.c} href={store} img={imgs.store} />
          <Pillar cls="pt-p-commission" emoji="🖌️" t={t.commission.t} p={t.commission.p} cta={t.commission.c} href="#encargar" img={imgs.commission}
            onClick={e => { e.preventDefault(); onQuote(); }}
            extra={<a className="pt-p2" href={lp(lang, '/murales')}>{t.commission.c2} →</a>} />
        </ul>
        <div className="pt-more">
          <span className="pt-morelabel">{t.more}</span>
          <ul className="pt-sgrid">
            <li className="pt-small pt-s-ripple"><span className="pt-emoji" aria-hidden="true">🎮</span>
              <div><h3><a className="pt-plink" href="/ripple/mty?ref=portada">{t.ripple.t}</a></h3><p>{t.ripple.p}</p></div><span className="pt-pcta" aria-hidden="true">{t.ripple.c} →</span></li>
            <li className="pt-small pt-s-cert"><span className="pt-emoji" aria-hidden="true">📜</span>
              <div><h3><a className="pt-plink" href="/certificado/CA-2026-001">{t.cert.t}</a></h3><p>{t.cert.p}</p></div><span className="pt-pcta" aria-hidden="true">{t.cert.c} →</span></li>
          </ul>
        </div>
      </div>
    </section>
  );
}

import React from 'react';
import { Lang } from '../copy';
import { HOME } from './homeCopy';
import { ZonasJson } from './useJson';

/* Cinco zonas culturales como pastillas de color plano (colores de zonas.json); todas llevan al mapa de /mty. */
const ORDER = ['norte', 'sur', 'oriente', 'centro', 'poniente'];

export default function ZonasStrip({ lang, zonas }: { lang: Lang; zonas: ZonasJson }) {
  const t = HOME[lang].zones;
  const keys = ORDER.filter(k => zonas.zonas[k]);
  if (!keys.length) return null;
  return (
    <section id="zonas" className="pt-band pt-zones" aria-labelledby="pt-zones-h">
      <div className="cl-in">
        <header className="pt-head">
          <span className="cl-label">{t.label}</span>
          <h2 id="pt-zones-h">{t.title}</h2>
          <p>{t.line}</p>
        </header>
        <ul className="pt-zlist">
          {keys.map(k => (
            <li key={k}><a className="pt-zchip" style={{ '--zc': zonas.zonas[k].color } as React.CSSProperties} href="/mty?ref=portada#mapa">{t.list[k] || zonas.zonas[k].n}</a></li>
          ))}
        </ul>
        <div className="pt-zcta"><a className="cl-btn cl-primary" href="/mty?ref=portada#mapa">{t.cta} →</a></div>
      </div>
    </section>
  );
}

import React, { useEffect, useState } from 'react';
import { Copy, Lang } from './copy';
import { Icon, Theme } from './Landing';
import SiteMenu, { MenuFoot, MenuItem } from './SiteMenu';

/* Botones del encabezado, iguales en todas las páginas React: idioma, modo, cuenta, carrito y Menú.
   En páginas estáticas es public/sitio/cabecera.js: si cambias uno, cambia el otro. */

const CART_KEY = 'cucoarts-carrito';   // la escribe la tienda (public/tienda/carrito.js): [{h, q}]
const TIENDA: Record<Lang, string> = { es: '/tienda/index.html', en: '/en/tienda/index.html' };
const TXT = {
  es: { cuenta: 'Mi cuenta', carrito: 'Carrito', vacio: 'vacío', pz: ['pieza', 'piezas'] },
  en: { cuenta: 'My account', carrito: 'Cart', vacio: 'empty', pz: ['item', 'items'] },
};

const svg = (d: React.ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
const USER = svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>);
const BAG = svg(<><path d="M5 8h14l-1 13H6L5 8z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></>);

const countCart = (): number => {
  try { return (JSON.parse(localStorage.getItem(CART_KEY) || '[]') as { q?: number }[]).reduce((s, i) => s + (Number(i.q) || 0), 0); }
  catch (e) { return 0; }
};

function useCartCount(): number {
  const [n, setN] = useState(countCart);
  useEffect(() => {
    const on = () => setN(countCart());
    window.addEventListener('storage', on);
    window.addEventListener('pageshow', on);   // al volver con "atrás" desde la tienda
    return () => { window.removeEventListener('storage', on); window.removeEventListener('pageshow', on); };
  }, []);
  return n;
}

type Props = { c: Copy; lang: Lang; setLang: (l: Lang) => void; theme: Theme; toggleTheme: () => void; items: MenuItem[]; foot: MenuFoot };

export default function SiteTools({ c, lang, setLang, theme, toggleTheme, items, foot }: Props) {
  const t = TXT[lang];
  const n = useCartCount();
  const dark = theme === 'dark';
  const themeName = dark ? c.theme.toLight : c.theme.toDark;
  const other = () => setLang(lang === 'es' ? 'en' : 'es');
  const cartName = `${t.carrito}, ${n ? `${n} ${t.pz[n === 1 ? 0 : 1]}` : t.vacio}`;
  return (
    <div className="cl-tools">
      <button type="button" className="cl-pill cl-ico" data-k="lang" onClick={other} aria-label={c.langBtn.label} title={c.langBtn.label}>{Icon.globe}</button>
      <button type="button" className="cl-pill cl-ico" data-k="theme" onClick={toggleTheme} aria-pressed={dark} aria-label={themeName} title={themeName}>{dark ? Icon.sun : Icon.moon}</button>
      <a className="cl-pill cl-ico" href={`${TIENDA[lang]}#/cuenta`} aria-label={t.cuenta} title={t.cuenta}>{USER}</a>
      <a className="cl-pill cl-ico" href={`${TIENDA[lang]}#/carrito`} aria-label={cartName} title={t.carrito}>{BAG}{n > 0 && <span className="cl-cnt" aria-hidden="true">{n}</span>}</a>
      <SiteMenu lang={lang} items={items} foot={foot} prefs={tab => (<>
        <button type="button" className="cl-pill" tabIndex={tab} onClick={other} aria-label={c.langBtn.label}>{Icon.globe}<span>{c.langBtn.short}</span></button>
        <button type="button" className="cl-pill cl-ico" tabIndex={tab} onClick={toggleTheme} aria-pressed={dark} aria-label={themeName} title={themeName}>{dark ? Icon.sun : Icon.moon}</button>
      </>)} />
    </div>
  );
}

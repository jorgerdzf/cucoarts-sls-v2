import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import './footer.css'
import CapturaContacto from '../captura/CapturaContacto'

// Pie de página de todo cucoarts.com. Misma identidad que la landing: bloque oscuro plano, Neue Montreal para el mensaje
// y Courier para los datos. El idioma sigue a la llave "cucoarts-lang" (la misma de la landing y de /rob).

type Lang = 'es' | 'en'
const MAIL = 'hello@cucoarts.com'

const WA = 'https://wa.me/528120321492'

const COPY = {
  es: {
    lema: ['DEL NORTE', 'CON AMOR'], about: 'Plataforma de descubrimiento artístico y cultural de Monterrey.', mail: 'Correo',
    explore: 'Explora', artists: 'Artistas', agenda: 'Agenda de arte', store: 'Tienda', murals: 'Murales', custom: 'Obra por encargo', us: 'Nosotros',
    help: 'Compras y ayuda', ship: 'Envíos', returns: 'Devoluciones', terms: 'Condiciones de compra', faq: 'Preguntas frecuentes', contact: 'Contacto',
    privacy: 'Aviso de privacidad', social: 'Redes sociales',
  },
  en: {
    lema: ['FROM THE NORTH', 'WITH LOVE'], about: 'Art and culture discovery platform from Monterrey.', mail: 'Email',
    explore: 'Explore', artists: 'Artists', agenda: 'Art calendar', store: 'Store', murals: 'Murals', custom: 'Custom art', us: 'About us',
    help: 'Shopping and help', ship: 'Shipping', returns: 'Returns', terms: 'Terms of sale', faq: 'FAQ', contact: 'Contact',
    privacy: 'Privacy notice', social: 'Social media',
  },
}

// Página desde la que se suscriben (se guarda con cada contacto). La ruta se toma en español, sin /en.
const ORIGEN: Record<string, string> = {
  '/': 'portada', '/husky': 'husky', '/murales': 'murales', '/murals': 'murales', '/arte-por-encargo': 'arte-por-encargo',
  '/custom-art': 'arte-por-encargo', '/descubre-monterrey': 'descubre', '/discover-monterrey': 'descubre', '/privacidad': 'privacidad',
}
const origenDe = (pathname: string) => ORIGEN[pathname.replace(/^\/en(?=\/|$)/, '').replace(/\/+$/, '') || '/'] || 'sitio'

// Mismas redes que la página de contacto de la tienda. En páginas estáticas, este pie es public/sitio/pie.js: si cambias uno, cambia el otro.
const REDES: [string, string, React.ReactNode][] = [
  ['Instagram', 'https://www.instagram.com/cucoarts/', <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/></>],
  ['TikTok', 'https://www.tiktok.com/@cucoarts.mx', <><path d="M14 3v12a4 4 0 1 1-4-4M14 3c.5 3 2.5 4.8 5 5"/></>],
  ['YouTube', 'https://www.youtube.com/@cucoarts', <><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/></>],
  ['Facebook', 'https://www.facebook.com/cucoarts', <><path d="M15 3h-1a4 4 0 0 0-4 4v14M7 12h8"/></>],
  ['X', 'https://x.com/cucoarts', <><path d="M4 4l16 16M20 4L4 20"/></>],
  ['LinkedIn', 'https://www.linkedin.com/company/cucoarts', <><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 10v7M7.5 7h.01M12 17v-7M12 13c0-4 5-4 5 0v4"/></>],
]

const ANCHO = '(min-width: 761px)'

// Grupo de enlaces: siempre abierto en escritorio, plegable en celular.
function Grupo({ titulo, className, children }: { titulo: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [ancho, setAncho] = useState(() => !!window.matchMedia?.(ANCHO).matches)
  useEffect(() => {
    const mq = window.matchMedia(ANCHO), on = () => setAncho(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return (
    <details className={className} open={ancho || open}>
      <summary tabIndex={ancho ? -1 : undefined} onClick={e => { e.preventDefault(); if (!ancho) setOpen(!open) }}>
        <h2 className="cf-h">{titulo}</h2><i aria-hidden="true">+</i>
      </summary>
      <ul>{React.Children.map(children, x => <li>{x}</li>)}</ul>
    </details>
  )
}

// El idioma sale de la URL (/en… = inglés, lo demás = español), igual que la landing y /husky.
function Footer() {
  const { pathname } = useLocation()
  const lang: Lang = pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'es'
  const c = COPY[lang]
  const tienda = lang === 'en' ? '/en/tienda' : '/tienda'
  const year = new Date().getFullYear()

  return (
    <footer className="cf cf2" lang={lang}>
      <div className="cf-in">
        <CapturaContacto key={origenDe(pathname)} lang={lang} origen={origenDe(pathname)} />
        <div className="top">
          <div className="id">
            <div className="firma fc">
              <a className="cf-logo" href={lang === 'en' ? '/en' : '/'}><span className="cf-sr">CUCO ARTS</span></a>
              <div>
                <p className="lema">{c.lema[0]}<br /><em>{c.lema[1]}</em></p>
                <span className="puntos" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
              </div>
            </div>
            <p className="cf-about">{c.about}</p>
            <div className="hablar">
              <a className="btn wa" href={WA} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className="btn" href={`mailto:${MAIL}`}>{c.mail}</a>
            </div>
          </div>
          <Grupo titulo={c.explore} className="explora">
            <a href={lang === 'en' ? '/en/artistas' : '/artistas'}>{c.artists}</a>
            <a href="/mty">{c.agenda}</a>
            <a href={`${tienda}/index.html`}>{c.store}</a>
            <a href={lang === 'en' ? '/en/murals' : '/murales'}>{c.murals}</a>
            <a href={lang === 'en' ? '/en/custom-art' : '/arte-por-encargo'}>{c.custom}</a>
            <a href="/nosotros">{c.us}</a>
          </Grupo>
          <Grupo titulo={c.help}>
            <a href={`${tienda}/envios.html`}>{c.ship}</a>
            <a href={`${tienda}/devoluciones.html`}>{c.returns}</a>
            <a href={`${tienda}/condiciones.html`}>{c.terms}</a>
            <a href={`${tienda}/preguntas.html`}>{c.faq}</a>
            <a href={`${tienda}/contacto.html`}>{c.contact}</a>
          </Grupo>
        </div>
        <div className="redes" role="group" aria-label={c.social}>
          {REDES.map(([n, u, p]) => (
            <a key={n} href={u} target="_blank" rel="noopener noreferrer" aria-label={n} title={n}><svg viewBox="0 0 24 24" aria-hidden="true">{p}</svg></a>
          ))}
        </div>
        <div className="cf-legal">
          <span>© {year} CUCO Cultural Collective México, S. de R.L. de C.V. · Monterrey, N.L.</span>
          <a href="/privacidad">{c.privacy}</a>
        </div>
      </div>
    </footer>
  )
}

export default Footer

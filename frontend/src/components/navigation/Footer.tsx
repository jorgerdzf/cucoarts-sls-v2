import React from 'react'
import { useLocation } from 'react-router-dom'
import './footer.css'
import CapturaContacto from '../captura/CapturaContacto'

// Pie de página de todo cucoarts.com. Misma identidad que la landing: bloque oscuro plano, Neue Montreal para el mensaje
// y Courier para los datos. El idioma sigue a la llave "cucoarts-lang" (la misma de la landing y de /rob).

type Lang = 'es' | 'en'
const MAIL = 'hello@cucoarts.com'

const COPY = {
  es: {
    tagline: 'Del norte con amor',
    about: 'Plataforma de descubrimiento artístico y cultural de Monterrey.',
    contact: 'Contacto',
    links: 'Enlaces',
    store: 'Tienda',
    privacy: 'Aviso de privacidad',
    home: 'Inicio',
    rights: 'Todos los derechos reservados.',
  },
  en: {
    tagline: 'From the north, with love',
    about: 'Art and culture discovery platform from Monterrey.',
    contact: 'Contact',
    links: 'Links',
    store: 'Store',
    privacy: 'Privacy notice',
    home: 'Home',
    rights: 'All rights reserved.',
  },
}

// Página desde la que se suscriben (se guarda con cada contacto). La ruta se toma en español, sin /en.
const ORIGEN: Record<string, string> = {
  '/': 'portada', '/husky': 'husky', '/murales': 'murales', '/murals': 'murales', '/arte-por-encargo': 'arte-por-encargo',
  '/custom-art': 'arte-por-encargo', '/descubre-monterrey': 'descubre', '/discover-monterrey': 'descubre', '/privacidad': 'privacidad',
}
const origenDe = (pathname: string) => ORIGEN[pathname.replace(/^\/en(?=\/|$)/, '').replace(/\/+$/, '') || '/'] || 'sitio'

// El idioma sale de la URL (/en… = inglés, lo demás = español), igual que la landing y /husky.
function Footer() {
  const { pathname } = useLocation()
  const lang: Lang = pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'es'
  const c = COPY[lang]
  const year = new Date().getFullYear()

  return (
    <footer className="cf" lang={lang}>
      <div className="cf-in">
        <CapturaContacto key={origenDe(pathname)} lang={lang} origen={origenDe(pathname)} />
        <div className="cf-grid">
          <div className="cf-brand">
            <a className="cf-logo" href={lang === 'en' ? '/en' : '/'}><span className="cf-sr">CUCO ARTS</span></a>
            <p className="cf-tag">{c.tagline}</p>
            <p className="cf-about">{c.about}</p>
          </div>
          <div className="cf-col">
            <h2 className="cf-h">{c.contact}</h2>
            <a href={`mailto:${MAIL}`}>{MAIL}</a>
            <span>Monterrey, N.L., México</span>
          </div>
          <div className="cf-col">
            <h2 className="cf-h">{c.links}</h2>
            <a href={lang === 'en' ? '/en' : '/'}>{c.home}</a>
            <a href="https://store.cucoarts.com">{c.store}</a>
            <a href="/privacidad">{c.privacy}</a>
          </div>
        </div>
        <div className="cf-legal">
          <span>© {year} CUCO Cultural Collective México, S. de R.L. de C.V.</span>
          <span>{c.rights}</span>
        </div>
      </div>
    </footer>
  )
}

export default Footer

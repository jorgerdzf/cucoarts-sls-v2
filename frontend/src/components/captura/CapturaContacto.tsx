import React, { useId, useRef, useState } from 'react'
import { sendContact, ContactTopic } from '../landing/api'
import './captura.css'

/* Captura de contactos para promociones y novedades (POST /requests, type 'contacto').
   Colapsada por defecto. Correo y WhatsApp son opcionales entre sí, pero cada dato necesita su propia casilla,
   que nunca viene marcada. Si cambia el texto de las casillas, cambiar CONTACTO_VERSION en backend/lambda/requests. */

type Lang = 'es' | 'en'
type Canal = 'correo' | 'whatsapp'
type Errores = Partial<Record<Canal | 'ok_correo' | 'ok_whatsapp' | 'contacto' | 'envio', string>>

const MAIL = 'hello@cucoarts.com'

const COPY = {
  es: {
    open: 'Recibe novedades',
    hint: 'Obra nueva y eventos de arte',
    lead: 'Deja tu correo, tu WhatsApp o los dos.',
    correo: 'Correo', correoPh: 'tu@correo.com',
    whatsapp: 'WhatsApp', whatsappPh: '81 1234 5678',
    waHelp: '10 dígitos si es de México; si no, con + y el código de tu país.',
    ok: { correo: 'Acepto recibir por correo', whatsapp: 'Acepto recibir por WhatsApp' },
    temas: { obra: 'novedades de obra, promociones', eventos: 'eventos' },
    and: ' y ',
    send: 'Suscribirme', sending: 'Enviando…',
    baja: 'Para mayores de 18 años. Te das de baja cuando quieras escribiendo a ' + MAIL + ' o respondiendo BAJA a nuestro mensaje.',
    privacy: 'Aviso de privacidad',
    done: '¡Listo! Guardamos tu suscripción.',
    errContacto: 'Escribe tu correo o tu WhatsApp.',
    errCorreo: 'Revisa tu correo: parece incompleto.',
    errWhatsapp: 'Revisa tu número: 10 dígitos, o + y el código de país.',
    errOk: { correo: 'Marca la casilla para escribirte por correo.', whatsapp: 'Marca la casilla para escribirte por WhatsApp.' },
    errFalta: { correo: 'Escribe tu correo o desmarca la casilla.', whatsapp: 'Escribe tu número o desmarca la casilla.' },
    errLimite: 'Hubo demasiados intentos. Inténtalo más tarde.',
    errEnvio: 'No pudimos guardarlo. Inténtalo en un rato o escríbenos a ' + MAIL + '.',
  },
  en: {
    open: 'Get updates',
    hint: 'New artwork and art events',
    lead: 'Leave your email, your WhatsApp, or both.',
    correo: 'Email', correoPh: 'you@email.com',
    whatsapp: 'WhatsApp', whatsappPh: '+1 512 555 0199',
    waHelp: '10 digits for Mexico; otherwise start with + and your country code.',
    ok: { correo: 'I agree to receive by email', whatsapp: 'I agree to receive by WhatsApp' },
    temas: { obra: 'new artwork updates, promotions', eventos: 'events' },
    and: ' and ',
    send: 'Subscribe', sending: 'Sending…',
    baja: 'For people 18 and older. Unsubscribe anytime by writing to ' + MAIL + ' or replying BAJA to our message.',
    privacy: 'Privacy notice (Spanish)',
    done: 'Done! Your subscription is saved.',
    errContacto: 'Enter your email or your WhatsApp.',
    errCorreo: 'Check your email: it looks incomplete.',
    errWhatsapp: 'Check your number: 10 digits, or + and country code.',
    errOk: { correo: 'Tick the box so we can email you.', whatsapp: 'Tick the box so we can message you on WhatsApp.' },
    errFalta: { correo: 'Enter your email or untick the box.', whatsapp: 'Enter your number or untick the box.' },
    errLimite: 'Too many attempts. Please try again later.',
    errEnvio: 'We could not save it. Try again in a bit or write to ' + MAIL + '.',
  },
}

/* Mismas reglas que el servidor (que es quien decide). */
const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 200
function whatsappOk(s: string) {
  if (!/^\+?[\d\s().-]+$/.test(s)) return false
  let d = s.replace(/\D/g, '')
  if (!s.startsWith('+')) {
    if (d.length === 10) d = '52' + d
    else if (!/^521?\d{10}$/.test(d)) return false
  }
  if (/^521\d{10}$/.test(d)) d = '52' + d.slice(3)
  if (d.startsWith('52') && d.length !== 12) return false
  return d.length >= 8 && d.length <= 15 && d[0] !== '0'
}

const CANALES: Canal[] = ['correo', 'whatsapp']
const TEMAS_DEFAULT: ContactTopic[] = ['obra', 'eventos']

export default function CapturaContacto({ lang, origen, temas = TEMAS_DEFAULT }: { lang: Lang; origen: string; temas?: ContactTopic[] }) {
  const c = COPY[lang]
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [val, setVal] = useState<Record<Canal, string>>({ correo: '', whatsapp: '' })
  const [ok, setOk] = useState<Record<Canal, boolean>>({ correo: false, whatsapp: false })
  const [err, setErr] = useState<Errores>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const form = useRef<HTMLFormElement>(null)
  const temasTxt = temas.map(t => c.temas[t]).join(c.and)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (status === 'sending') return
    const e2: Errores = {}
    CANALES.forEach(k => {
      const v = val[k].trim()
      if (v && !(k === 'correo' ? emailOk(v) : whatsappOk(v))) e2[k] = k === 'correo' ? c.errCorreo : c.errWhatsapp
      else if (v && !ok[k]) e2[k === 'correo' ? 'ok_correo' : 'ok_whatsapp'] = c.errOk[k]
      else if (!v && ok[k]) e2[k] = c.errFalta[k]
    })
    if (!Object.keys(e2).length && !val.correo.trim() && !val.whatsapp.trim()) e2.contacto = c.errContacto
    setErr(e2)
    const primero = (['correo', 'ok_correo', 'whatsapp', 'ok_whatsapp', 'contacto'] as const).find(k => e2[k])
    if (primero) { form.current?.querySelector<HTMLInputElement>(`[name="${primero === 'contacto' ? 'correo' : primero}"]`)?.focus(); return }
    setStatus('sending')
    const website = (form.current?.elements.namedItem('website') as HTMLInputElement | null)?.value || ''
    try {
      await sendContact({
        lang, website, origen, temas,
        correo: val.correo.trim(), ok_correo: ok.correo,
        whatsapp: val.whatsapp.trim(), ok_whatsapp: ok.whatsapp,
      })
      setStatus('sent')
    } catch (x) {
      setStatus('idle')
      setErr({ envio: x instanceof Error && x.message === 'limite' ? c.errLimite : c.errEnvio })
    }
  }

  const campo = (k: Canal) => {
    const okName = k === 'correo' ? 'ok_correo' : 'ok_whatsapp' as const
    const id = `${uid}-${k}`
    const describe = [err[k] ? `${id}-err` : '', k === 'whatsapp' ? `${id}-help` : ''].filter(Boolean).join(' ') || undefined
    return (
      <div className="cc-field">
        <label className="cc-label" htmlFor={id}>{c[k]}</label>
        <input id={id} name={k} type={k === 'correo' ? 'email' : 'tel'} inputMode={k === 'correo' ? 'email' : 'tel'}
          autoComplete={k === 'correo' ? 'email' : 'tel'} maxLength={k === 'correo' ? 200 : 25}
          placeholder={k === 'correo' ? c.correoPh : c.whatsappPh} value={val[k]}
          aria-invalid={!!err[k]} aria-describedby={describe}
          onChange={e => setVal({ ...val, [k]: e.target.value })} />
        {k === 'whatsapp' && <p className="cc-help" id={`${id}-help`}>{c.waHelp}</p>}
        {err[k] && <p className="cc-err" id={`${id}-err`} role="alert">{err[k]}</p>}
        <label className="cc-check">
          <input type="checkbox" name={okName} checked={ok[k]} aria-invalid={!!err[okName]} onChange={e => setOk({ ...ok, [k]: e.target.checked })} />
          <span>{c.ok[k]} {temasTxt}.</span>
        </label>
        {err[okName] && <p className="cc-err" role="alert">{err[okName]}</p>}
      </div>
    )
  }

  return (
    <section className="cc" aria-label={c.open}>
      <button type="button" className="cc-toggle" aria-expanded={open} aria-controls={`${uid}-panel`} onClick={() => setOpen(!open)}>
        <span><strong>{c.open}</strong><small>{c.hint}</small></span>
        <i aria-hidden="true">{open ? '−' : '+'}</i>
      </button>
      <div id={`${uid}-panel`} className="cc-panel" hidden={!open}>
        {status === 'sent' ? (
          <p className="cc-done" role="status">{c.done}</p>
        ) : (
          <form ref={form} onSubmit={submit} noValidate>
            <p className="cc-lead">{c.lead}</p>
            <div className="cc-grid">{campo('correo')}{campo('whatsapp')}</div>
            <div className="cc-hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            {err.contacto && <p className="cc-err" role="alert">{err.contacto}</p>}
            {err.envio && <p className="cc-err" role="alert">{err.envio}</p>}
            <button type="submit" className="cc-send" disabled={status === 'sending'}>{status === 'sending' ? c.sending : c.send}</button>
            <p className="cc-fine">{c.baja} <a href="/privacidad" target="_blank" rel="noopener noreferrer">{c.privacy}</a></p>
          </form>
        )}
      </div>
    </section>
  )
}

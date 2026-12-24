'use strict';

/* Cuentas sin contraseña: se entra con un enlace que llega al correo (un solo uso, 15 min). No se guardan contraseñas.
 * Los pedidos se ligan por el correo de la compra; solo quien abre su correo puede verlos. */

const crypto = require('crypto');
const L = require('./lib');

const ENLACE_MIN = 15, SESION_DIAS = 30, MAX_ENLACES_HORA = 5, MAX_ENLACES_DIA = 100;
const azar = () => crypto.randomBytes(32).toString('base64url');

function crearCuentas({ store, correo, urlBase, sal = '', mostrarEnlace = false, maxEnlacesDia = MAX_ENLACES_DIA, avisarA, ahora = () => new Date() }) {
  const seg = () => Math.floor(ahora().getTime() / 1000);

  async function pedirEnlace(email, ip, lang) {
    const c = L.limpio(email, 120).toLowerCase();
    if (!L.esCorreo(c)) throw new L.ErrorTienda('correo');
    for (const quien of [c, ip].filter(Boolean)) {
      const n = await store.sumar('LIMC', crypto.createHmac('sha256', sal).update(quien + '|' + ahora().toISOString().slice(0, 13)).digest('hex'), seg() + 7200);
      if (n > MAX_ENLACES_HORA) throw new L.ErrorTienda('limite', 429);
    }
    /* tope de todo el sitio: se cuenta después del límite por persona, para que un solo origen no lo agote */
    const hoy = await store.sumar('LIMC', 'dia|' + ahora().toISOString().slice(0, 10), seg() + 2 * 86400);
    if (hoy > maxEnlacesDia) {
      if (hoy === maxEnlacesDia + 1 && avisarA) await correo.enviar({ para: avisarA, asunto: 'Tienda: se alcanzó el tope diario de correos de acceso', texto: `Hoy se pidieron más de ${maxEnlacesDia} enlaces para entrar. No se envían más hasta mañana (UTC). La compra sin cuenta sigue funcionando.` }).catch(() => {});
      throw new L.ErrorTienda('limite', 429);
    }
    const t = azar(), enlace = L.urlDe(urlBase, L.idioma(lang)) + '#/entrar/' + t;
    await store.transact([{ put: { pk: 'LOGIN', sk: L.sha256(t), correo: c, vence: seg() + ENLACE_MIN * 60, expira: seg() + 3600 } }]);
    await correo.enviar(lang === 'en'
      ? { para: c, asunto: 'CUCO ARTS: your sign-in link', texto: `Sign in to your account with this link (it works once, for ${ENLACE_MIN} minutes):\n${enlace}\n\nIf you didn't ask for it, ignore this email.\nCUCO ARTS` }
      : { para: c, asunto: 'CUCO ARTS: tu enlace para entrar', texto: `Entra a tu cuenta con este enlace (sirve una vez, por ${ENLACE_MIN} minutos):\n${enlace}\n\nSi no lo pediste, ignora este correo.\nCUCO ARTS` });
    return mostrarEnlace ? { enlaceLocal: enlace } : {};       // solo la prueba local; nunca en AWS
  }

  async function entrar(token, confirmar) {
    const sk = L.sha256(token), m = await store.get('LOGIN', sk);
    if (!m || seg() > m.vence) throw new L.ErrorTienda('enlace', 401);
    if (confirmar !== true) return { correo: m.correo };
    const usado = await store.transact([{ del: { pk: 'LOGIN', sk }, si: [['correo', '=', m.correo]] }]);
    if (!usado.ok) throw new L.ErrorTienda('enlace', 401);
    const s = azar();
    await store.transact([{ put: { pk: 'SESION', sk: L.sha256(s), correo: m.correo, expira: seg() + SESION_DIAS * 86400 } }]);
    return { sesion: s, correo: m.correo };
  }

  async function quien(sesion) {
    const m = sesion && (await store.get('SESION', L.sha256(sesion)));
    if (!m || seg() > m.expira) throw new L.ErrorTienda('sesion', 401);
    return m.correo;
  }

  async function ver(sesion) {
    const c = await quien(sesion), k = L.sha256(c);
    const perfil = await store.get('PERFIL', k);
    const pedidos = [];
    for (const { sk: id } of await store.query('CTA#' + k)) {
      const p = await store.get('PEDIDO', id);
      if (p && p.historial.some((e) => e.estado === 'pagado')) pedidos.push({ id, fecha: p.creado, estado: p.estado, total: p.total, seguimiento: p.seguimiento, obras: p.items.map((l) => (l.talla ? `${l.titulo} (${l.talla})` : l.titulo)) });
    }
    return { correo: c, perfil: perfil ? { nombre: perfil.nombre, telefono: perfil.telefono, direccion: perfil.direccion } : null, pedidos: pedidos.sort((a, b) => b.fecha.localeCompare(a.fecha)) };
  }

  async function guardar(sesion, { contacto, direccion } = {}) {
    const c = await quien(sesion);
    const q = L.validarContacto({ ...contacto, correo: c });
    await store.transact([{ put: { pk: 'PERFIL', sk: L.sha256(c), nombre: q.nombre, telefono: q.telefono, direccion: direccion ? L.validarDireccion(direccion) : null } }]);
    return {};
  }

  async function salir(sesion) {
    if (sesion) await store.transact([{ del: { pk: 'SESION', sk: L.sha256(sesion) } }]);
    return {};
  }

  /* Borra perfil, sesiones, enlaces pendientes e índice de pedidos. Los pedidos pagados se conservan (entrega, devoluciones y
   * obligaciones fiscales) y su enlace de seguimiento sigue sirviendo. */
  async function borrar(sesion, confirmar) {
    const c = await quien(sesion), k = L.sha256(c);
    if (confirmar !== true) throw new L.ErrorTienda('confirmar');
    const dels = [{ del: { pk: 'PERFIL', sk: k } }, ...(await store.query('CTA#' + k)).map((x) => ({ del: { pk: 'CTA#' + k, sk: x.sk } }))];
    for (const pk of ['LOGIN', 'SESION']) for (const x of await store.query(pk)) if (x.correo === c) dels.push({ del: { pk, sk: x.sk } });
    /* la sesión con la que se pidió va al final: si algo falla a medias, se puede repetir */
    dels.sort((a, b) => Number(a.del.sk === L.sha256(sesion)) - Number(b.del.sk === L.sha256(sesion)));
    for (let i = 0; i < dels.length; i += 25) await store.transact(dels.slice(i, i + 25));
    return {};
  }

  return { pedirEnlace, entrar, ver, guardar, salir, borrar };
}

module.exports = { crearCuentas };

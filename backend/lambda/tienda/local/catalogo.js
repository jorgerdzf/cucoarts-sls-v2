'use strict';

/* Panel de catálogo, SOLO LOCAL (lo monta server.js con --catalogo=<carpeta>). En esa carpeta quedan:
 *   borrador.json   lo guardado sin publicar
 *   cambios.json    lo publicado por el panel (se aplica encima de la base: datos.js y catalogo.json del repo)
 *   datos.js, catalogo.json   lo que resulta: lo que ve la tienda y lo que cobra el servidor
 *   historial.jsonl, respaldos/   quién cambió qué y el cambios.json anterior
 * Publicar no toca el repo ni AWS. El estado de cada pieza se mueve con escrituras condicionales, como en una compra.
 * Las obras y artistas nuevos viven en los mismos cambios.json; las fotos subidas, en la misma carpeta (ver fotos.js). */

const fs = require('fs'), path = require('path'), os = require('os');
const L = require('../lib');
const C = require('../catalogo_panel');
const { crearFotos, MAX_BYTES } = require('./fotos');

const CAMPOS = ['t', 'a', 'precio', 'tecnica', 'cat', 'medidas', 'marco', 'hecho', 'ubic', 'estado', 'unidades', 'tallas', 'sobrePedido'];
const NOMBRES = { t: 'Título', a: 'Artista', precio: 'Precio', tecnica: 'Técnica', cat: 'Tipo de obra', medidas: 'Medidas', marco: 'Marco', hecho: 'Hecho en', ubic: 'Ubicación', estado: 'Estado', unidades: 'Piezas disponibles', tallas: 'Existencias por talla', sobrePedido: 'Sobre pedido' };
const MARCOS = ['', 'incluido', 'no incluido', 'opcional'];
const TIPOS_OBRA = ['', 'pintura', 'acuarela', 'dibujo', 'grabado', 'serigrafia', 'escultura', 'papel', 'mixta', 'urbano', 'objeto', 'playeras'];
const MAX_FOTOS = 12;
const slug = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const libre = (base, ocupado) => { let s = base, n = 2; while (ocupado(s)) s = base + '-' + n++; return s; };

const leerJson = (f, def) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : def);
const escribir = (f, texto) => { fs.writeFileSync(f + '.tmp', texto); fs.renameSync(f + '.tmp', f); };

function crearCatalogo({ carpeta, datosBase, catalogoBase, store, ahora = () => new Date() }) {
  fs.mkdirSync(path.join(carpeta, 'respaldos'), { recursive: true });
  const F = Object.fromEntries(['borrador.json', 'cambios.json', 'datos.js', 'catalogo.json', 'historial.jsonl'].map((n) => [n.split('.')[0], path.join(carpeta, n)]));
  const catalogo = {};      // el mismo objeto que usa el servidor: se rellena al publicar
  let datos;
  const fotos = crearFotos(carpeta);

  function construir(cambios) {
    const base = C.leerDatos(fs.readFileSync(datosBase, 'utf8'));
    const d = C.aplicar(base, cambios);
    return { d, cat: C.exportar(d, leerJson(catalogoBase, null)) };
  }
  function instalar({ d, cat }) {
    datos = d; Object.assign(catalogo, cat);
    escribir(F.datos, C.escribirDatos(d));
    escribir(F.catalogo, C.escribirCatalogo(cat));
  }
  instalar(construir(leerJson(F.cambios, {})));

  const piezas = async () => new Map((await store.query('PIEZA')).map((p) => [p.sk, p]));

  /* Playeras: una pieza por talla. Se juntan para el estado y se lee lo libre de cada una. */
  function deTallas(o, ps) {
    if (o.sobrePedido) return { tallas: o.tallas, unidades: 0, estado: o.oculta ? 'oculta' : 'disponible', sobrePedido: true };
    const l = Object.keys(o.tallas).map((t) => ({ t, p: ps.get('p-' + o.h + '.' + t) }));
    const tallas = Object.fromEntries(l.map(({ t, p }) => [t, p ? p.libres : o.tallas[t]]));
    const unidades = Object.values(tallas).reduce((n, x) => n + x, 0);
    const estado = o.oculta || l.every(({ p }) => p && p.retirada) ? 'oculta' : unidades > 0 ? 'disponible' : l.some(({ p }) => p && p.reservadas > 0) ? 'apartada' : 'vendida';
    return { tallas, unidades, estado, sobrePedido: false };
  }

  /* Lo que hay hoy: la ficha publicada y, para el estado, la pieza (una venta en línea o en sala manda). */
  function actual(o, ps) {
    const p = ps.get('p-' + o.h);
    const estado = o.oculta || (p && p.retirada) ? 'oculta' : !p ? C.estadoDe(o) : p.libres > 0 ? 'disponible' : p.reservadas > 0 ? 'apartada' : 'vendida';
    return { t: o.t, a: o.a, precio: o.precio, tecnica: o.tecnica || '', cat: o.cat || '', medidas: o.medidas || '', marco: o.marco || '', hecho: o.hecho || '', ubic: o.ubic || '',
      estado, unidades: p ? p.libres : o.disp ? Math.max(1, o.stock || 1) : 0, fotos: o.imgs.map((i) => i.u), ...(o.tallas ? deTallas(o, ps) : {}) };
  }

  /* El borrador: { <obra>: { campos, visto, nueva } , _artistas: { <slug>: ficha } } */
  const leerBorrador = () => { const b = leerJson(F.borrador, {}), { _artistas = {}, ...obras } = b; return { obras, artistas: _artistas }; };
  const escribirBorrador = ({ obras, artistas }) => {
    const usados = Object.fromEntries(Object.entries(artistas).filter(([s]) => Object.values(obras).some((b) => b.campos.a === s)));
    escribir(F.borrador, JSON.stringify({ ...obras, ...(Object.keys(usados).length ? { _artistas: usados } : {}) }, null, 1));
  };
  const artistasCon = (nuevos) => ({ ...Object.fromEntries(Object.entries(nuevos).map(([s, a]) => [s, { slug: s, nombre: a.nombre }])), ...datos.artistas });

  const dicho = (artistas) => (k, v) => (k === 'precio' ? '$' + Number(v).toLocaleString('en-US') : k === 'a' ? (artistas[v] || {}).nombre || v : k === 'ubic' ? v || 'México' : v === '' ? 'sin dato' : String(v));
  function frases(artistas, antes, campos) {
    const d = dicho(artistas);
    return Object.keys(campos).map((k) => {
      if (k !== 'fotos') return `${NOMBRES[k]}: ${d(k, antes[k])} → ${d(k, campos[k])}`;
      const a = antes.fotos, b = campos.fotos;
      return a.length === b.length && b.every((u) => a.includes(u)) ? 'Fotos en otro orden' : `Fotos: ${a.length} → ${b.length}`;
    });
  }
  const vacia = { t: '', a: '', precio: '', tecnica: '', cat: '', medidas: '', marco: '', hecho: '', ubic: '', estado: 'disponible', unidades: 1, fotos: [] };

  async function lista() {
    const borrador = leerBorrador(), artistas = artistasCon(borrador.artistas), ps = await piezas(), pendientes = [], nuevas = [];
    const obras = datos.obras.map((o) => {
      const hoy = actual(o, ps), b = borrador.obras[o.h];
      if (b) pendientes.push({ h: o.h, t: o.t, cambios: frases(artistas, hoy, b.campos) });
      return { h: o.h, ...hoy, ...(b ? b.campos : {}), pendiente: !!b, estadoHoy: hoy.estado };
    });
    for (const [h, b] of Object.entries(borrador.obras)) {
      if (!b.nueva) continue;
      const c = b.campos;
      nuevas.push({ h, ...vacia, ...c, pendiente: true, nueva: true, estadoHoy: null });
      pendientes.unshift({ h, t: c.t, cambios: [`Obra nueva de ${(artistas[c.a] || {}).nombre}, $${c.precio.toLocaleString('en-US')}, ${c.fotos.length} ${c.fotos.length === 1 ? 'foto' : 'fotos'}`] });
    }
    return { generado: datos.generado, artistas: Object.values(artistas).map((a) => ({ s: a.slug, n: a.nombre })).sort((x, y) => x.n.localeCompare(y.n, 'es')), obras: [...nuevas, ...obras], pendientes };
  }

  /* El servidor no confía en lo que mande la pantalla. */
  const mal = (campo) => { throw new L.ErrorTienda('campo', 400, { campo }); };
  function limpiar(c, artistas, propias) {
    const out = {};
    for (const k of CAMPOS) {
      if (c[k] === undefined) continue;
      let v = c[k];
      if (k === 'precio') { v = Number(v); if (!Number.isInteger(v) || v < 1 || v > 10000000) mal(NOMBRES[k]); }
      else if (k === 'sobrePedido') { if (typeof v !== 'boolean') mal(NOMBRES[k]); }
      else if (k === 'tallas') {
        const e = v && typeof v === 'object' ? Object.entries(v) : [];
        if (!e.length || e.some(([t, n]) => !L.TALLAS.includes(t) || n === '' || !Number.isInteger(Number(n)) || Number(n) < 0 || Number(n) > 999)) mal(NOMBRES[k]);
        v = Object.fromEntries(L.TALLAS.filter((t) => v[t] !== undefined).map((t) => [t, Number(v[t])]));
      }
      else if (k === 'unidades') { v = Number(v); if (c[k] === '' || !Number.isInteger(v) || v < 0 || v > 999) mal(NOMBRES[k]); }
      else {
        v = L.limpio(v, k === 'tecnica' ? 200 : 120);
        if (k === 't' && !v) mal(NOMBRES[k]);
        if (k === 'a' && !Object.prototype.hasOwnProperty.call(artistas, v)) mal(NOMBRES[k]);
        if (k === 'marco' && !MARCOS.includes(v)) mal(NOMBRES[k]);
        if (k === 'cat' && !TIPOS_OBRA.includes(v)) mal(NOMBRES[k]);
        if (k === 'estado' && !['disponible', 'vendida', 'oculta'].includes(v)) mal(NOMBRES[k]);
      }
      out[k] = v;
    }
    if (c.fotos !== undefined) {   // solo las que la obra ya tenía o las subidas en este panel
      const v = c.fotos;
      if (!Array.isArray(v) || v.length > MAX_FOTOS || new Set(v).size !== v.length || v.some((u) => !propias.has(u))) mal('Fotos');
      out.fotos = v.slice();
    }
    return out;
  }

  function artistaDe(a, artistas) {
    const nombre = L.limpio(a && a.nombre, 80);
    if (!slug(nombre)) mal('Nombre del artista');
    const igual = Object.values(artistas).find((x) => x.nombre.toLowerCase() === nombre.toLowerCase());
    if (igual) return { s: igual.slug };                                  // ya existe: no se duplica
    const ig = L.limpio(a.ig, 40).replace(/^@/, '');
    if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) mal('Instagram');
    return { s: libre(slug(nombre), (s) => s === '_artistas' || Object.prototype.hasOwnProperty.call(artistas, s)), ficha: { nombre, ubicacion: L.limpio(a.ubicacion, 80), intro: L.limpio(a.intro, 1200), ig: ig || null } };
  }

  /* h vacío = obra nueva. artistaNuevo = { nombre, ubicacion, ig, intro } */
  async function guardar({ h, campos, artistaNuevo } = {}) {
    const borrador = leerBorrador(), ps = await piezas();
    const o = datos.obras.find((x) => x.h === h), previo = borrador.obras[h];
    if (h && !o && !(previo && previo.nueva)) throw new L.ErrorTienda('obra_desconocida');
    const artistas = artistasCon(borrador.artistas), entrada = { ...campos };
    if (artistaNuevo) {
      const r = artistaDe(artistaNuevo, artistas);
      entrada.a = r.s;
      if (r.ficha) { borrador.artistas[r.s] = r.ficha; artistas[r.s] = { slug: r.s, nombre: r.ficha.nombre }; }
    }
    const propias = new Set([...Object.keys(fotos.lista()), ...(o ? o.imgs.map((i) => i.u) : [])]);
    const c = limpiar(entrada, artistas, propias);

    if (!o) {   // obra nueva: se guarda completa
      const n = { ...vacia, ...c };
      if (!n.t) mal('Título');
      if (!n.a) mal('Artista');
      if (!n.precio) mal('Precio');
      if (!n.cat) mal('Tipo de obra');
      if (n.estado === 'vendida') n.unidades = 0; else if (!n.unidades) { if (n.estado === 'disponible') n.estado = 'vendida'; else n.unidades = 1; }
      if (!n.fotos.length && n.estado !== 'oculta') throw new L.ErrorTienda('sin_foto');
      const cat = leerJson(catalogoBase, { obras: {} }).obras;
      const nuevo = h || libre(slug(n.t) || 'obra', (s) => s === '_artistas' || borrador.obras[s] || datos.obras.some((x) => x.h === s) || cat[s] || ps.has('p-' + s) || Object.prototype.hasOwnProperty.call(Object.prototype, s));
      borrador.obras[nuevo] = { nueva: true, campos: n, visto: null };
      escribirBorrador(borrador);
      return { h: nuevo };
    }

    const hoy = actual(o, ps);
    if (o.tallas) return guardarTallas(borrador, ps, o, hoy, c);
    delete c.tallas;
    const p = ps.get('p-' + h);
    const dif = Object.fromEntries(Object.entries(c).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(hoy[k])));
    if (c.estado && c.estado !== C.estadoDe(o)) dif.estado = c.estado;    // la ficha publicada también cuenta, no solo la pieza
    /* estado y piezas van juntos: vendida u oculta no llevan cantidad; volver a disponible lleva al menos una */
    let estado = dif.estado || hoy.estado;
    if (estado === 'disponible' && dif.unidades === 0) { dif.estado = estado = 'vendida'; }
    if (estado !== 'disponible') delete dif.unidades;
    else if (dif.estado) dif.unidades = c.unidades || Math.max(1, hoy.unidades);
    if (dif.fotos && !dif.fotos.length && estado !== 'oculta') throw new L.ErrorTienda('sin_foto');
    if (Object.keys(dif).length) borrador.obras[h] = { campos: dif, visto: p ? p.libres : null };
    else delete borrador.obras[h];
    escribirBorrador(borrador);
    return { h, sinCambios: !Object.keys(dif).length };
  }

  /* Playeras: se capturan las existencias de cada talla; vendida = todas en cero. visto = lo libre de cada talla al guardar. */
  function guardarTallas(borrador, ps, o, hoy, c) {
    delete c.unidades;
    const sobre = c.sobrePedido === undefined ? hoy.sobrePedido : c.sobrePedido;
    if (sobre) {                          // sin existencias: solo importa si se ve o no
      delete c.tallas;
      if (c.estado === 'vendida') mal('Estado');
    }
    const tallas = { ...hoy.tallas, ...(c.tallas || {}) };
    delete c.tallas;
    const dif = Object.fromEntries(Object.entries(c).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(hoy[k])));
    const cambian = !sobre && (hoy.sobrePedido || Object.keys(tallas).some((t) => tallas[t] !== hoy.tallas[t]));
    let estado = dif.estado || hoy.estado;
    if (!sobre && estado === 'disponible' && !Object.values(tallas).some((n) => n > 0)) {
      if (dif.estado) mal('Existencias por talla');          // volver a la venta pide al menos una talla
      dif.estado = estado = 'vendida';
    }
    if (estado === 'disponible' && (cambian || dif.estado)) dif.tallas = tallas;
    if (dif.fotos && !dif.fotos.length && estado !== 'oculta') throw new L.ErrorTienda('sin_foto');
    const visto = Object.fromEntries(Object.keys(tallas).map((t) => { const p = ps.get('p-' + o.h + '.' + t); return [t, p ? p.libres : null]; }));
    if (Object.keys(dif).length) borrador.obras[o.h] = { campos: dif, visto };
    else delete borrador.obras[o.h];
    escribirBorrador(borrador);
    return { h: o.h, sinCambios: !Object.keys(dif).length };
  }

  async function descartar({ h } = {}) {
    const borrador = leerBorrador();
    delete borrador.obras[h];
    escribirBorrador(borrador);
    return {};
  }

  /* Cómo debe quedar la pieza. Se rechaza si alguien la está pagando o si se vendió después de guardar el borrador. */
  function opPieza(p, c) {
    const set = {};
    if (c.estado === 'oculta') set.retirada = true;
    else {
      const n = c.estado === 'vendida' ? 0 : c.unidades;
      set.retirada = false;
      set.libres = n;
      set.vendidas = Math.max(0, p.vendidas + p.libres - n);
    }
    return { update: { pk: 'PIEZA', sk: p.sk }, set, si: [['libres', '=', p.libres], ['reservadas', '=', 0], ['retirada', '=', p.retirada]] };
  }

  /* Lo mismo, talla por talla. tope = nunca subir existencias (al regresar una versión anterior). */
  function opsTallas(ps, h, tallas, c) {
    const ops = [];
    for (const t of Object.keys(tallas)) {
      const sk = 'p-' + h + '.' + t, p = ps.get(sk), n = c.estado === 'vendida' ? 0 : tallas[t];
      if (!p) ops.push({ put: { pk: 'PIEZA', sk, obra: h, talla: t, libres: n, reservadas: 0, vendidas: 0, retirada: c.estado === 'oculta', exposicion: null }, si: [['pk', 'no_existe']] });
      else ops.push(opPieza(p, c.estado === 'oculta' ? c : { estado: 'disponible', unidades: n }));
    }
    return ops;
  }

  async function publicar() {
    const borrador = leerBorrador();
    const antes = leerJson(F.cambios, {}), cambios = JSON.parse(JSON.stringify(antes)), registro = [], ops = [], choques = [];
    const ps = await piezas(), medidas = fotos.lista(), sello = ahora().toISOString();
    for (const [h, b] of Object.entries(borrador.obras)) {
      const o = datos.obras.find((x) => x.h === h), p = ps.get('p-' + h);
      const { fotos: urls, ...c } = b.campos;
      if (urls) {
        const conocidas = new Map([...(o ? o.imgs : []), ...Object.values(medidas)].map((i) => [i.u, i]));
        c.imgs = urls.map((u) => conocidas.get(u) || mal('Fotos'));
      }
      if (b.nueva) {
        if (o || p) { choques.push(b.campos.t); continue; }
        const libres = c.estado === 'vendida' ? 0 : c.unidades;
        ops.push({ put: { pk: 'PIEZA', sk: 'p-' + h, obra: h, libres, reservadas: 0, vendidas: 0, retirada: c.estado === 'oculta', exposicion: null }, si: [['pk', 'no_existe']] });
        cambios[h] = { nueva: sello, ...c };
        if (borrador.artistas[c.a]) cambios._artistas = { ...cambios._artistas, [c.a]: borrador.artistas[c.a] };
        registro.push({ h, antes: null, despues: c });
        continue;
      }
      if (!o) continue;
      if (o.tallas) {
        const sobre = c.sobrePedido === undefined ? o.sobrePedido : c.sobrePedido;
        if (!sobre && (c.estado !== undefined || c.tallas !== undefined)) {
          const tallas = c.tallas || actual(o, ps).tallas;
          const movida = Object.keys(tallas).some((t) => { const q = ps.get('p-' + h + '.' + t); return q && (q.reservadas > 0 || (!o.sobrePedido && q.libres !== (b.visto || {})[t])); });
          if (movida) choques.push(o.t);
          else ops.push(...opsTallas(ps, h, tallas, c.estado === undefined ? { estado: 'disponible' } : c));
        }
      } else if (c.estado !== undefined || c.unidades !== undefined) {
        if (!p || p.reservadas > 0 || p.libres !== b.visto) choques.push(o.t);
        else ops.push(opPieza(p, c));
      }
      cambios[h] = { ...cambios[h], ...c };
      const era = { ...actual(o, ps), imgs: o.imgs };
      registro.push({ h, antes: Object.fromEntries(Object.keys(c).map((k) => [k, era[k]])), despues: c });
    }
    if (!registro.length) throw new L.ErrorTienda('sin_cambios');
    if (choques.length) throw new L.ErrorTienda('pieza_cambio', 409, { obras: choques });
    const nuevo = construir(cambios);                         // si algo está mal, falla aquí y no se mueve nada
    if (ops.length && !(await store.transact(ops)).ok) throw new L.ErrorTienda('pieza_cambio', 409, { obras: [] });

    escribir(path.join(carpeta, 'respaldos', `cambios-${sello.replace(/[:.]/g, '-')}.json`), JSON.stringify(antes, null, 1));
    escribir(F.cambios, JSON.stringify(cambios, null, 1));
    instalar(nuevo);
    fs.appendFileSync(F.historial, JSON.stringify({ fecha: sello, quien: os.userInfo().username, obras: registro }) + '\n');
    escribir(F.borrador, '{}');
    return { publicadas: registro.length };
  }

  /* Carga una publicación anterior (el cambios.json que había en internet) para revisarla y volver a subirla. Lo creado
   * después no se borra: queda oculto. Las piezas de prueba de esta PC siguen a la ficha. */
  async function restaurar({ cambios: previos, vendidas = [] } = {}) {
    const antes = leerJson(F.cambios, {}), cambios = JSON.parse(JSON.stringify(previos || {})), eran = datos;
    for (const [h, v] of Object.entries(antes)) if (h !== '_artistas' && v.nueva && !cambios[h]) cambios[h] = { ...v, estado: 'oculta' };
    if (antes._artistas) cambios._artistas = { ...antes._artistas, ...cambios._artistas };
    const ps = await piezas(), ops = [];
    /* Regresar nunca devuelve existencias: lo vendido hoy (ficha, pieza de esta PC o internet) queda vendido, y las
     * unidades no suben. Para volver a ofrecer algo hay que marcarlo disponible a mano. */
    for (const o of construir(cambios).d.obras) {
      const a = eran.obras.find((x) => x.h === o.h), p = ps.get('p-' + o.h);
      if (o.sobrePedido) continue;
      if (o.tallas) {          // por talla: se queda la menor entre la versión anterior y lo que hay hoy
        if (!o.oculta && a && a.tallas) {
          const hoy = actual(a, ps).tallas;
          const tallas = Object.fromEntries(Object.entries(o.tallas).map(([t, n]) => [t, Math.min(n, hoy[t] === undefined ? n : hoy[t])]));
          cambios[o.h] = { ...cambios[o.h], tallas, estado: Object.values(tallas).some((n) => n > 0) ? 'disponible' : 'vendida' };
        }
        continue;
      }
      const vendida = vendidas.includes(o.h) || (!!a && C.estadoDe(a) === 'vendida') || (!!p && p.libres === 0 && (p.vendidas > 0 || p.reservadas > 0));
      const quedan = a && a.disp ? Math.max(1, a.stock || 1) : null;
      if (vendida && !o.oculta) cambios[o.h] = { ...cambios[o.h], estado: 'vendida' };
      else if (!o.oculta && o.disp && quedan && (o.stock || 1) > quedan) cambios[o.h] = { ...cambios[o.h], estado: 'disponible', unidades: quedan };
    }
    const nuevo = construir(cambios);
    for (const o of nuevo.d.obras) {
      const a = eran.obras.find((x) => x.h === o.h), p = ps.get('p-' + o.h);
      if (o.sobrePedido) continue;
      if (o.tallas) {
        if (Object.keys(o.tallas).every((t) => { const q = ps.get('p-' + o.h + '.' + t); return !q || !q.reservadas; })) ops.push(...opsTallas(ps, o.h, o.tallas, o.oculta ? { estado: 'oculta' } : { estado: 'disponible' }));
        continue;
      }
      if (!a || !p || p.reservadas > 0 || (C.estadoDe(a) === C.estadoDe(o) && a.stock === o.stock)) continue;
      ops.push(opPieza(p, o.oculta ? { estado: 'oculta' } : { estado: o.disp ? 'disponible' : 'vendida', unidades: Math.max(1, o.stock || 1) }));
    }
    if (ops.length) await store.transact(ops);
    escribir(path.join(carpeta, 'respaldos', `cambios-${ahora().toISOString().replace(/[:.]/g, '-')}.json`), JSON.stringify(antes, null, 1));
    escribir(F.cambios, JSON.stringify(cambios, null, 1));
    instalar(nuevo);
    escribir(F.borrador, '{}');
    return {};
  }

  /* de uno en uno: dos clics seguidos no se pisan */
  let fila = Promise.resolve();
  const enFila = (fn) => (b) => { const r = fila.then(() => fn(b)); fila = r.catch(() => {}); return r; };

  return { catalogo, archivoDatos: F.datos, carpetaFotos: fotos.carpeta, subirFoto: fotos.subir, restaurar: enFila(restaurar), lista: enFila(lista), guardar: enFila(guardar), descartar: enFila(descartar), publicar: enFila(publicar) };
}

/* Mismas protecciones que el panel de pedidos: sin CORS, JSON y encabezado propio obligatorios, y se revisa el origen. */
function rutasCatalogo({ panel, base, publicacion }) {
  const archivos = { '/catalogo': ['catalogo.html', 'text/html; charset=utf-8'], '/catalogo/app.js': ['catalogo-app.js', 'text/javascript; charset=utf-8'] };
  let subiendo = false;
  const acciones = {
    guardar: panel.guardar, descartar: panel.descartar, publicar: panel.publicar,
    ...(publicacion ? {
      subir: async (b) => { if (subiendo) throw new L.ErrorTienda('subiendo', 409); subiendo = true; try { return await publicacion.aplicar(b); } finally { subiendo = false; } },
      regresar: async () => panel.restaurar(await publicacion.anterior()),
    } : {}),
  };
  const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };

  /* la foto llega tal cual (binario), con tope de tamaño */
  const binario = (req) => new Promise((ok, mal) => {
    const t = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n <= MAX_BYTES) t.push(c); });
    req.on('end', () => (n > MAX_BYTES ? mal(new L.ErrorTienda('foto_grande', 413)) : ok(Buffer.concat(t))));
    req.on('error', mal);
  });

  return async function atender(req, res, url, leerCuerpo) {
    const a = archivos[url.pathname];
    if (a && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': a[1], 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });
      res.end(fs.readFileSync(path.join(__dirname, a[0])));
      return true;
    }
    if (!url.pathname.startsWith('/api/catalogo/')) return false;
    if (req.headers['x-panel'] !== '1' || (req.headers.origin && req.headers.origin !== base)) { json(res, 403, { ok: false }); return true; }
    const accion = url.pathname.slice('/api/catalogo/'.length);
    try {
      if (accion === 'lista' && req.method === 'GET') json(res, 200, { ok: true, ...(await panel.lista()) });
      else if (accion === 'nube' && req.method === 'GET' && publicacion) json(res, 200, { ok: true, ...(await publicacion.plan()) });
      else if (accion === 'foto' && req.method === 'POST' && /^(image\/|application\/octet-stream)/.test(req.headers['content-type'] || '')) {
        json(res, 200, { ok: true, ...(await panel.subirFoto(await binario(req))) });
      }
      else if (req.method === 'POST' && Object.prototype.hasOwnProperty.call(acciones, accion) && /^application\/json/.test(req.headers['content-type'] || '')) {
        json(res, 200, { ok: true, ...(await acciones[accion](JSON.parse(await leerCuerpo(req)))) });
      } else json(res, 404, { ok: false });
    } catch (e) {
      if (e instanceof L.ErrorTienda) json(res, e.status, { ok: false, error: e.codigo, ...e.extra });
      else { console.log('catalogo', e.message); json(res, 500, { ok: false, error: 'interno' }); }
    }
    return true;
  };
}

module.exports = { crearCatalogo, rutasCatalogo };

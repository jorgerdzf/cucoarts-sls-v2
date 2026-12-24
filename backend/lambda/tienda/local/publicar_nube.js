'use strict';

/* «Subir a internet»: lleva lo publicado en el panel (carpeta de datos) al bucket que leen la tienda y el servidor.
 *   plan()              qué va a cambiar, qué lo impide y una huella de todo eso
 *   aplicar({ huella }) solo si nada cambió desde que se revisó:
 *        1) fotos nuevas  2) respaldo de lo que hay  3) piezas (condicional)  4) catálogo y datos  5) páginas por obra
 *   anterior()          el cambios.json que estaba antes de la última subida (para cargarlo en el panel y volver a subir)
 * En el bucket: catalogo/ es privado (servidor y respaldos); fotos/ y tienda/obra/ se ven por CloudFront. */

const fs = require('fs'), path = require('path'), crypto = require('crypto');
const C = require('../catalogo_panel');
const { valido, LLAVE } = require('../catalogo_vivo');
const { generar } = require('../paginas_obra');
const { ErrorTienda, piezasDe, conTalla } = require('../lib');
const { TAMANOS, archivo } = require('./fotos');
const { publicarFeed } = require('./feed');

const K = { catalogo: LLAVE, datos: 'fotos/catalogo/datos.js', cambios: 'catalogo/cambios.json', publicado: 'catalogo/publicado.json', respaldos: 'catalogo/respaldos/', paginas: 'tienda/obra/', paginasEn: 'en/tienda/obra/' };
const leerJson = (f, def) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : def);
const VER = { t: 'Título', a: 'Artista', precio: 'Precio', tecnica: 'Técnica', cat: 'Tipo', medidas: 'Medidas', marco: 'Marco', hecho: 'Hecho en', ubic: 'Ubicación' };
const dicho = (k, v) => (k === 'precio' && v != null ? '$' + v.toLocaleString('en-US') : v == null || v === '' ? 'sin dato' : String(v));

function diferencias(antes, ahora) {
  const previas = new Map(antes.obras.map((o) => [o.h, o])), out = [];
  for (const o of ahora.obras) {
    const a = previas.get(o.h); previas.delete(o.h);
    if (!a) { out.push({ h: o.h, t: o.t, cambios: [`Obra nueva, ${dicho('precio', o.precio)}${o.oculta ? ', oculta' : ''}`] }); continue; }
    const c = Object.keys(VER).filter((k) => (a[k] || null) !== (o[k] || null)).map((k) => `${VER[k]}: ${dicho(k, a[k])} → ${dicho(k, o[k])}`);
    if (C.estadoDe(a) !== C.estadoDe(o)) c.push(`Estado: ${C.estadoDe(a)} → ${C.estadoDe(o)}`);
    else if (!a.sobrePedido !== !o.sobrePedido) c.push(o.sobrePedido ? 'Pasa a sobre pedido' : 'Vuelve a manejar existencias');
    else if (o.tallas && JSON.stringify(a.tallas) !== JSON.stringify(o.tallas)) c.push('Tallas: ' + Object.entries(o.tallas).map(([t, n]) => `${t} ${n}`).join(', '));
    else if (o.disp && (a.stock || 1) !== (o.stock || 1)) c.push(`Piezas: ${a.stock || 1} → ${o.stock || 1}`);
    if (a.imgs.map((i) => i.u).join() !== o.imgs.map((i) => i.u).join()) c.push(`Fotos: ${a.imgs.length} → ${o.imgs.length}`);
    if (c.length) out.push({ h: o.h, t: o.t, cambios: c });
  }
  for (const a of previas.values()) if (!a.oculta) out.push({ h: a.h, t: a.t, cambios: ['Deja de mostrarse'] });
  return out;
}

function crearPublicacion({ carpeta, datosBase, catalogoBase, nube, ahora = () => new Date(), feed = publicarFeed }) {
  const registro = path.join(carpeta, 'nube.json');

  async function preparar() {
    const conf = await nube.configuracion();
    const datos = C.leerDatos(fs.readFileSync(path.join(carpeta, 'datos.js'), 'utf8'));
    const local = leerJson(path.join(carpeta, 'catalogo.json'), null);
    if (!valido(local)) throw new ErrorTienda('catalogo_malo', 409);

    const [rCat, rDatos, rCambios, rPub] = await Promise.all([K.catalogo, K.datos, K.cambios, K.publicado].map((k) => nube.leer(k)));
    const antes = {
      cat: rCat ? JSON.parse(rCat) : leerJson(catalogoBase, null),
      datos: C.leerDatos(rDatos || fs.readFileSync(datosBase, 'utf8')),
      cambios: rCambios ? JSON.parse(rCambios) : {},
      id: rPub ? JSON.parse(rPub).id : null,
    };
    const bloqueos = [], avisos = [];
    if (antes.id && antes.id !== leerJson(registro, {}).id) bloqueos.push('Lo que está en internet no se subió desde esta carpeta del panel. No se sube encima: revisa que sea la carpeta correcta (panel_datos).');

    /* lo que estaba en internet y aquí ya no viene no se borra del servidor: queda oculto y sin piezas */
    const obras = { ...local.obras };
    for (const [h, o] of Object.entries(antes.cat.obras)) if (!obras[h]) obras[h] = { ...o, unidades: 0, oculta: true, ...(o.tallas ? { tallas: C.sinExistencias(o.tallas) } : {}) };
    const cat = { generado: local.generado, obras };

    const store = nube.store(conf.tabla, conf.modo);
    const piezas = new Map((await store.query('PIEZA')).map((p) => [p.sk, p]));
    const ops = [], libresDespues = new Map();
    for (const o of Object.values(obras)) {
      if (o.sobrePedido) { libresDespues.set(o.h, o.oculta ? 0 : 1); continue; }     // sin piezas ni existencias
      const r = antes.cat.obras[o.h], oculta = r && !!o.oculta !== !!r.oculta;
      const previas = new Map(r ? piezasDe(r).map((z) => [z.pieza, z.unidades]) : []);
      let total = 0, hay = 0, vendida = false;
      for (const z of piezasDe(o)) {
        const p = piezas.get(z.pieza), nombre = conTalla({ titulo: o.titulo, talla: z.talla });
        hay += z.unidades;
        if (!p) {
          ops.push({ put: { pk: 'PIEZA', sk: z.pieza, obra: o.h, ...(z.talla ? { talla: z.talla } : {}), libres: z.unidades, reservadas: 0, vendidas: 0, retirada: !!o.oculta, exposicion: null }, si: [['pk', 'no_existe']] });
          total += o.oculta ? 0 : z.unidades;
          continue;
        }
        let libres = p.libres, retirada = p.retirada;
        const antesU = previas.get(z.pieza), regresa = !!(r && r.sobrePedido);          // vuelve a manejar existencias
        const unidades = regresa || (antesU !== undefined && z.unidades !== antesU);
        if (unidades || oculta) {
          if (p.reservadas > 0) { bloqueos.push(`«${nombre}»: alguien la está pagando ahora. Inténtalo en una hora.`); continue; }
          if (unidades && !regresa && p.libres !== antesU && z.unidades > p.libres) { bloqueos.push(`«${nombre}»: se vendió en internet. Márcala vendida y súbela; solo si de verdad la tienes de vuelta, márcala disponible después.`); continue; }
          if (unidades) libres = z.unidades;
          retirada = !!o.oculta;
          if (libres !== p.libres || retirada !== p.retirada) ops.push({ update: { pk: 'PIEZA', sk: p.sk }, set: { libres, retirada, vendidas: Math.max(0, p.vendidas + p.libres - libres) }, si: [['libres', '=', p.libres], ['reservadas', '=', 0], ['retirada', '=', p.retirada]] });
        }
        total += retirada ? 0 : libres;
        if (!retirada && libres === 0 && z.unidades > 0 && p.reservadas === 0) vendida = nombre;
      }
      libresDespues.set(o.h, total);
      if (vendida && hay > 0) avisos.push(`«${vendida}» ya se vendió en internet y el catálogo la sigue marcando disponible. Márcala vendida cuando puedas.`);
    }

    const nuevas = [...new Set(datos.obras.flatMap((o) => o.imgs.map((i) => (i.u.match(/^\/fotos\/v1\/web\/(n-[0-9a-f]+)\.webp$/) || [])[1])).filter(Boolean))];
    const hay = new Set(nuevas.length ? await nube.listar('fotos/v1/') : []);
    const fotos = nuevas.flatMap((n) => TAMANOS.map((c) => ({ llave: `fotos/v1/${c}/${archivo(c, n)}`, archivo: path.join(carpeta, 'fotos', c, archivo(c, n)), tipo: c === 'correo' ? 'image/jpeg' : 'image/webp' }))).filter((f) => !hay.has(f.llave));
    if (fotos.some((f) => !fs.existsSync(f.archivo))) bloqueos.push('Faltan archivos de fotos en la carpeta del panel.');

    const cambios = diferencias(antes.datos, datos);
    const huella = crypto.createHash('sha256').update(JSON.stringify([conf, antes.id, datos, cat, ops, fotos.map((f) => f.llave)])).digest('hex').slice(0, 20);
    return { conf, datos, cat, antes, store, ops, fotos, cambios, bloqueos, avisos, huella, libresDespues };
  }

  async function plan() {
    const p = await preparar();
    return { modo: p.conf.modo, cambios: p.cambios, fotos: p.fotos.length / TAMANOS.length, avisos: p.avisos, bloqueos: p.bloqueos, huella: p.huella, hayAnterior: !!p.antes.id };
  }

  async function aplicar({ huella } = {}) {
    const p = await preparar();
    if (p.huella !== huella) throw new ErrorTienda('plan_cambio', 409);
    if (p.bloqueos.length) throw new ErrorTienda('bloqueado', 409, { bloqueos: p.bloqueos });
    const id = ahora().toISOString().replace(/[:.]/g, '-');

    for (const f of p.fotos) await nube.subir(f.llave, f.archivo, f.tipo, 'public, max-age=31536000, immutable', true);

    const carpetaR = K.respaldos + id + '/';
    await nube.escribir(carpetaR + 'catalogo.json', C.escribirCatalogo(p.antes.cat), 'application/json', 'no-store');
    await nube.escribir(carpetaR + 'datos.js', C.escribirDatos(p.antes.datos), 'text/javascript; charset=utf-8', 'no-store');
    await nube.escribir(carpetaR + 'cambios.json', JSON.stringify(p.antes.cambios), 'application/json', 'no-store');

    /* las piezas primero: si una venta se cruzó, aquí se detiene y el catálogo publicado no cambia */
    for (let i = 0; i < p.ops.length; i += 100) if (!(await p.store.transact(p.ops.slice(i, i + 100))).ok) throw new ErrorTienda('pieza_cambio', 409, { obras: [] });

    await nube.escribir(K.catalogo, C.escribirCatalogo(p.cat), 'application/json', 'no-store');
    await nube.escribir(K.datos, C.escribirDatos(p.datos), 'text/javascript; charset=utf-8', 'public, max-age=60');
    await nube.escribir(K.cambios, JSON.stringify(leerJson(path.join(carpeta, 'cambios.json'), {})), 'application/json', 'no-store');
    await nube.escribir(K.publicado, JSON.stringify({ id, anterior: p.antes.id, respaldo: carpetaR }), 'application/json', 'no-store');
    fs.writeFileSync(registro, JSON.stringify({ id }));

    let paginas;
    for (const [lang, sub, destino] of [['es', 'paginas', K.paginas], ['en', 'paginas-en', K.paginasEn]]) {
      const dir = path.join(carpeta, sub);
      fs.mkdirSync(dir, { recursive: true });
      paginas = generar(p.datos, { lang, real: p.conf.modo === 'real', disponible: (o) => (p.libresDespues.get(o.h) || 0) > 0 });
      for (const f of fs.readdirSync(dir)) if (!paginas[f]) fs.rmSync(path.join(dir, f));
      /* solo se reescribe lo que cambió, para que solo eso se vuelva a subir */
      for (const [f, texto] of Object.entries(paginas)) { const r = path.join(dir, f); if (!fs.existsSync(r) || fs.readFileSync(r, 'utf8') !== texto) fs.writeFileSync(r, texto); }
      await nube.sincronizarPaginas(dir, destino);
    }

    /* catálogos de Google y Meta: si fallan, la tienda ya quedó publicada; se avisa y se reintenta al volver a subir */
    let catalogos = null;
    try { catalogos = await feed({ nube, datos: p.datos, carpeta, disponible: (o) => (p.libresDespues.get(o.h) || 0) > 0 }); }
    catch (e) { console.error('catalogos', e.message); }

    return { publicadas: p.cambios.length, fotos: p.fotos.length / TAMANOS.length, paginas: Object.keys(paginas).length - 1, catalogos };
  }

  /* Devuelve también las que en internet ya no se pueden vender: al cargar la versión anterior no deben revivir. */
  async function anterior() {
    const conf = await nube.configuracion();
    const pub = await nube.leer(K.publicado);
    const t = pub && (await nube.leer(JSON.parse(pub).respaldo + 'cambios.json'));
    if (!t) throw new ErrorTienda('sin_respaldo', 404);
    const cat = JSON.parse((await nube.leer(K.catalogo)) || '{"obras":{}}');
    const piezas = new Map((await nube.store(conf.tabla, conf.modo).query('PIEZA')).map((p) => [p.sk, p]));
    const vendidas = Object.values(cat.obras).filter((o) => {
      const l = piezasDe(o).map((z) => piezas.get(z.pieza));
      return !o.sobrePedido && ((!o.oculta && o.unidades === 0) || l.every((p) => !!p && p.libres === 0 && (p.vendidas > 0 || p.reservadas > 0)));
    }).map((o) => o.h);
    return { cambios: JSON.parse(t), vendidas };
  }

  return { plan, aplicar, anterior };
}

module.exports = { crearPublicacion, diferencias, K };

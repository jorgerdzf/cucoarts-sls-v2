/* Datos vivos de la tienda para los perfiles: precio, disponibilidad, fotos y enlaces de compra salen de
   /fotos/catalogo/datos.js (lo que sube el panel con «Subir a internet») y, si el build puso la API, de /tienda/estado
   (lo apartado o vendido en el momento). Si algo falla, el perfil se queda con datos/<artista>-obras.json.
   La misma conversión la usa scripts/perfiles.js para generar ese respaldo. */
(function (root) {
  'use strict';
  const API = null/*__TIENDA__*/;   // la pone scripts/tienda-config.js después del build

  /* una obra de la tienda en el formato del perfil; `antes` = la misma obra en el respaldo (conserva lo curado a mano) */
  function obra(v, antes) {
    const a = antes || {};
    const tecnica = a.tecnica === '' || (a.tecnica && v.tecnica && a.tecnica.indexOf(v.tecnica + ' · ') === 0) ? a.tecnica : v.tecnica || a.tecnica || '';
    return {
      id: v.h, titulo: v.t || a.titulo || '', precio: v.precio,
      existencia: v.sobrePedido ? 1 : v.disp ? Math.max(1, v.stock || 1) : 0, estado: 'active', tecnica,
      categoria: v.cat === 'playeras' ? 'prenda' : v.cat || a.categoria || null,
      medidas: v.medidas || a.medidas || null,
      imgs: (v.imgs || []).map((i) => (i.u.charAt(0) === '/' ? 'https://cucoarts.com' + i.u : i.u)),
      url: 'https://cucoarts.com/tienda/index.html#/obra/' + v.h,
      ...(v.hecho ? { hecho_en: v.hecho } : {}), ...(v.marco ? { marco: v.marco } : {}),
      ...(v.sobrePedido ? { sobrePedido: true } : {}), ...(v.ubic ? { fuera: true } : {}), ...(v.cert ? { cert: v.cert } : {}),
    };
  }
  /* obras de un artista en el catálogo: respeta el orden del respaldo y agrega las nuevas al final */
  function obrasDe(cat, slug, respaldo) {
    const antes = new Map((respaldo || []).map((o) => [o.id, o]));
    const pos = new Map((respaldo || []).map((o, i) => [o.id, i]));
    return cat.obras.filter((v) => v.a === slug && !v.oculta && v.precio > 0)
      .map((v) => obra(v, antes.get(v.h)))
      .sort((x, y) => (pos.has(x.id) ? pos.get(x.id) : 1e6) - (pos.has(y.id) ? pos.get(y.id) : 1e6));
  }
  /* disponibilidad en vivo: misma regla que la tienda (solo vienen las obras que cambiaron) */
  function aplica(obras, disp) {
    obras.forEach((o) => {
      const d = disp[o.id];
      if (!d || o.sobrePedido) return;
      o.existencia = d.libres > 0 ? d.libres : 0;
      o.apartada = d.estado === 'reservada';
    });
    return obras;
  }
  function leeCatalogo(texto) {
    const m = /window\.CUCO\s*=([\s\S]*?);?\s*$/.exec(texto);
    const d = m && JSON.parse(m[1]);
    if (!d || !Array.isArray(d.obras) || !d.obras.length) throw new Error('catálogo vacío');
    return d;
  }

  const conLimite = (ms, p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('tarde')), ms))]);
  let cat = null, est = null;
  const catalogo = () => cat || (cat = fetch('/fotos/catalogo/datos.js').then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(leeCatalogo));
  const estado = () => est || (est = !API ? Promise.reject(new Error('sin api'))
    : fetch(API.base + '/estado', { headers: API.key ? { 'X-Api-Key': API.key } : {} }).then((r) => r.json()).then((j) => { if (!j.ok) throw new Error('estado'); return j.disponibilidad; }));

  /* /fotos/v1/web/ tiene versiones chicas en w360, w540 y w800 (igual que tienda/foto.js) */
  const foto = (u, w) => (!u ? '' : u.indexOf('/fotos/v1/web/') < 0 || w > 800 ? u : u.replace('/web/', w <= 360 ? '/w360/' : w <= 540 ? '/w540/' : '/w800/'));

  const api = { obra, obrasDe, aplica, leeCatalogo, catalogo, estado, conLimite, foto };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CUCO_VIVA = api;
})(this);

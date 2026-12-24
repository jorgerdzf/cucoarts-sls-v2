/* Botón «Volver arriba», compartido: <script src="/sitio/arriba.js" defer></script>
   Aparece tras bajar una pantalla. Se esconde si taparía «Ver más», un formulario o el pie (o lo marcado con data-sin-arriba),
   y mientras haya una ventana o el menú abierto. Idioma: el de <html lang>. */
(function () {
  'use strict';
  if (document.querySelector('.cuco-arriba')) return;
  var st = document.createElement('style');
  st.textContent = '.cuco-arriba{position:fixed;right:max(14px,env(safe-area-inset-right,0px));bottom:max(16px,env(safe-area-inset-bottom,0px));z-index:40;width:48px;height:48px;padding:0;display:grid;place-items:center;border-radius:50%;border:2px solid var(--ink,#232322);background:var(--card,#fff);color:var(--ink,#232322);font:700 24px/1 system-ui,sans-serif;box-shadow:3px 3px 0 var(--ink,#232322);cursor:pointer;transition:opacity .2s,transform .2s,visibility .2s}' +
    '.cuco-arriba:hover,.cuco-arriba:focus-visible{background:var(--ink,#232322);color:var(--bg,#F5F1F1)}' +
    '.cuco-arriba.no{opacity:0;visibility:hidden;transform:translateY(12px);pointer-events:none}' +
    '@media (prefers-reduced-motion:reduce){.cuco-arriba{transition:none}}@media print{.cuco-arriba{display:none}}';
  document.head.appendChild(st);
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'cuco-arriba no'; b.textContent = '↑';
  b.setAttribute('aria-label', document.documentElement.lang.slice(0, 2) === 'en' ? 'Back to top' : 'Volver arriba');
  document.body.appendChild(b);

  var EVITA = '#verMas,form,footer,[data-sin-arriba]';
  function tapa() {
    var w = document.documentElement.clientWidth, h = window.innerHeight;
    /* lugar que ocupa el botón, con un margen */
    var x = w - 14 - 48 - 8, y = h - 16 - 48 - 8;
    return [].some.call(document.querySelectorAll(EVITA), function (e) {
      var r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.right > x && r.bottom > y && r.top < h;
    });
  }
  function ventana() {
    return document.body.style.overflow === 'hidden' || document.documentElement.style.overflow === 'hidden';
  }
  var pendiente = false;
  function pinta() {
    pendiente = false;
    b.classList.toggle('no', window.scrollY < window.innerHeight * 0.9 || ventana() || tapa());
  }
  function pide() { if (!pendiente) { pendiente = true; requestAnimationFrame(pinta); } }
  addEventListener('scroll', pide, { passive: true });
  addEventListener('resize', pide);
  /* secciones que se abren, piezas que se agregan, menú o ventana */
  if (window.ResizeObserver) new ResizeObserver(pide).observe(document.body);
  new MutationObserver(pide).observe(document.body, { attributes: true, attributeFilter: ['style'] });
  b.onclick = function (e) {
    var quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    window.scrollTo({ top: 0, behavior: quieto ? 'instant' : 'smooth' });
    /* con teclado, el foco sube con la página */
    if (!e.detail) { var l = document.querySelector('header a[href]'); if (l) l.focus({ preventScroll: true }); }
  };
  pinta();
})();

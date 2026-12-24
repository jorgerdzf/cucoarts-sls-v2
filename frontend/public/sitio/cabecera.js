/* Botones del encabezado para las páginas estáticas (perfiles, certificado, nosotros, expo, tienda): idioma, modo,
   cuenta y carrito, solo icono. En React es SiteTools.tsx: si cambias uno, cambia el otro.
   Idioma y modo no duplican lógica: pulsan el botón que la página ya tiene (queda oculto). Sin botón de idioma, no se muestra.
   Uso automático: <script src="/sitio/cabecera.js" data-caja="…" data-tema="#…" data-idioma="#…" data-tienda="…"></script>
   En celular (760 px) idioma y modo pasan al menú abierto (sitemenu.js llama a CUCOCAB.prefs). */
(function(){
  const me=document.currentScript, r=document.documentElement;
  const css=document.createElement('link'); css.rel='stylesheet'; css.href=new URL('cabecera.css',me.src).href; document.head.appendChild(css);
  const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
  const IC={
    idioma:svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>'),
    moon:svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
    sun:svg('<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>'),
    cuenta:svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'),
    carrito:svg('<path d="M5 8h14l-1 13H6L5 8z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>')};
  const T={es:{idioma:'Cambiar a inglés',corto:'EN',night:'Modo noche',day:'Modo día',cuenta:'Mi cuenta',carrito:'Carrito',vacio:'vacío',pz:['pieza','piezas']},
           en:{idioma:'Cambiar a español',corto:'ES',night:'Night mode',day:'Day mode',cuenta:'My account',carrito:'Cart',vacio:'empty',pz:['item','items']}};
  let o=null, bts={}, forzado=null;
  const t=()=>T[((o&&o.lang?o.lang():r.lang)||'es').slice(0,2)==='en'?'en':'es'];
  const oscuro=()=>r.dataset.theme?r.dataset.theme==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
  /* llave de la tienda: [{h:obra, q:piezas}] */
  const piezas=()=>{try{return (JSON.parse(localStorage.getItem('cucoarts-carrito'))||[]).reduce((s,i)=>s+(+i.q||0),0)}catch(e){return 0}};
  const pon=(el,ic,nombre,extra)=>{el.innerHTML=ic+(extra||'');el.setAttribute('aria-label',nombre);el.title=nombre};
  function pinta(n){
    if(!o)return;
    if(typeof n==='number')forzado=n;
    const x=t(), c=forzado===null?piezas():forzado;
    if(bts.idioma)pon(bts.idioma,IC.idioma,x.idioma);
    pon(bts.tema,oscuro()?IC.sun:IC.moon,oscuro()?x.day:x.night);
    pon(bts.cuenta,IC.cuenta,x.cuenta);
    if(o.base)['cuenta','carrito'].forEach(k=>{bts[k].href=(t()===T.en?'/en':'')+'/tienda/index.html#/'+k});
    pon(bts.carrito,IC.carrito,x.carrito+', '+(c?c+' '+x.pz[c===1?0:1]:x.vacio),c?'<span class="cu-cnt" aria-hidden="true">'+c+'</span>':'');
    bts.carrito.title=x.carrito;
  }
  const crea=(tag,clave)=>{const e=document.createElement(tag);e.className='cu-b';e.dataset.cu=clave;if(tag==='button')e.type='button';return e};
  function montar(opts){
    if(o||!opts.caja||!opts.tema)return;
    o=opts;
    /* sin base propia: la tienda del idioma de la página (se recalcula en pinta) */
    const base=o.tienda===undefined?'/tienda/index.html':o.tienda;
    bts={tema:crea('button','tema'),cuenta:crea('a','cuenta'),carrito:crea('a','carrito')};
    if(o.idioma){bts.idioma=crea('button','idioma');o.idioma.classList.add('cu-orig');bts.idioma.onclick=()=>o.idioma.click()}
    o.tema.classList.add('cu-orig'); bts.tema.onclick=()=>o.tema.click();
    ['cuenta','carrito'].forEach(k=>{bts[k].href=base+'#/'+k;bts[k].dataset.nav=k});
    o.base=o.tienda===undefined;
    o.caja.classList.add('cu-caja');
    o.caja.prepend(...[bts.idioma,bts.tema,bts.cuenta,bts.carrito].filter(Boolean));
    new MutationObserver(()=>pinta()).observe(r,{attributes:true,attributeFilter:['lang','data-theme']});
    matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change',()=>pinta());
    addEventListener('storage',e=>{if(e.key==='cucoarts-carrito'){forzado=null;pinta()}});
    addEventListener('pageshow',e=>{if(e.persisted){forzado=null;pinta()}});
    pinta();
  }
  /* idioma y modo dentro del menú abierto (celular) */
  function prefs(panel,h){
    if(!o)return;
    const top=panel.querySelector('.cl-menu-top'); if(!top)return;
    const caja=document.createElement('div'); caja.className='cu-prefs';
    const x=t();
    const boton=(ic,texto,nombre,fn)=>{const b=document.createElement('button');b.type='button';b.className='cu-pref';b.tabIndex=h.tab;b.setAttribute('aria-label',nombre);b.title=nombre;b.innerHTML=ic+(texto?'<span>'+texto+'</span>':'');b.onclick=fn;caja.appendChild(b)};
    if(o.idioma)boton(IC.idioma,x.corto,x.idioma,()=>{o.idioma.click();h.redibuja()});
    boton(oscuro()?IC.sun:IC.moon,'',oscuro()?x.day:x.night,()=>{o.tema.click();h.redibuja()});
    top.insertBefore(caja,top.querySelector('.cl-menu-x'));
  }
  window.CUCOCAB={montar,pinta,prefs};
  const d=me.dataset;
  if(d.caja)montar({caja:document.querySelector(d.caja),tema:document.querySelector(d.tema),idioma:d.idioma?document.querySelector(d.idioma):null,tienda:d.tienda});
})();

/* Copia de MTY_PROTOTIPO/src/sitemenu.js (menú de cucoarts.com) adaptada al encabezado compartido de los perfiles: se dibuja en .sh-top .nav; el idioma sale de cucoarts-lang. */
/* Recorrido curatorial en 5 pilares: Descubre MTY → Catálogo → Eventos y Expos → Proyectos → RIPPLE.
   Mismas secciones, orden y etiquetas que SiteMenu.tsx de la landing (si cambias una, cambia la otra). */
(function(){
  /* data-cuco-lang en <html> fija el idioma (la tienda aún no tiene inglés) */
  const leeLang=()=>{const f=document.documentElement.dataset.cucoLang;if(f)return f;try{return localStorage.getItem('cucoarts-lang')==='en'?'en':'es'}catch(e){return 'es'}};
  let LANG=leeLang();
  const TXT={
    es:{menu:'Menú',close:'Cerrar menú',here:'estás aquí',label:'Menú principal',city:'Ciudad',cityMore:'Más ciudades pronto',
      g1:'En Monterrey',g2:'Llévate o pide',sell:'¿Eres artista? Vende tu obra',ripple:'RIPPLE · juega y suma puntos',connect:'Escríbenos',copy:'Copiar enlace',copied:'¡Enlace copiado!',
      i1:'Hoy',s1:'Exposiciones y eventos vigentes',i2:'Mapa y zonas',s2:'Encuentra arte por zona',i3:'Artistas',s3:'Quiénes son y cómo trabajan',
      i4:'Arte en la calle',s4:'Murales alrededor de la ciudad',i5:'Guía de la ciudad',s5:'Por dónde empezar',i6:'Comprar obra',s6:'Obra original y ediciones',
      i7:'Encargar',s7:'Murales, obra por encargo y cotizador',
      v: {
        today: { k: 'Agenda', t: 'Qué ver en Monterrey', d: 'Exposiciones y eventos de arte vigentes, con fecha y lugar.', c: 'Ver agenda', cr: 'Foto: Rob' },
        map: { k: 'Mapa', t: 'Arte por zona', d: 'Elige una zona de la ciudad y mira qué espacios de arte hay en ella.', c: 'Abrir mapa', cr: 'Foto: Andrés Tsez' },
        artists: { k: 'Artistas', t: 'Conoce a quien lo crea', d: 'Su historia, su técnica, su taller y dónde ver su obra.', c: 'Ver perfiles', cr: 'Mina Martins en su taller' },
        street: { k: 'Arte urbano', t: 'Murales de la ciudad', d: 'Los primeros murales registrados: quién los pintó, con qué estilo y dónde están.', c: 'Recorrer murales', cr: 'Mural: Greometría · Foto: @xnl.artecalle' },
        guide: { k: 'Guía', t: '¿No sabes por dónde empezar?', d: 'Qué hay esta semana, un día por zona, murales y artistas en un solo lugar.', c: 'Ver la guía', cr: 'Foto: Palmira del Río' },
        buy: { k: 'Tienda', t: 'Llévate arte de aquí', d: 'Obra original y ediciones de artistas de Monterrey.', c: 'Ir a la tienda', cr: 'Obra: Ana Ahedo' },
        order: { k: 'Por encargo', t: 'Tu idea, hecha por un artista', d: 'Un mural o una obra a tu medida: cuéntanos qué quieres y cotiza.', c: 'Empezar', cr: 'Mural: Eliezer Blanco' },
      }},
    en:{menu:'Menu',close:'Close menu',here:'you are here',label:'Main menu',city:'City',cityMore:'More cities soon',
      g1:'In Monterrey',g2:'Take it home or commission',sell:'Are you an artist? Sell your art',ripple:'RIPPLE · play and earn points',connect:'Write to us',copy:'Copy link',copied:'Link copied!',
      i1:'Today',s1:'Current shows and events',i2:'Map and zones',s2:'Find art by area',i3:'Artists',s3:'Who they are and how they work',
      i4:'Street art',s4:'Murals around the city',i5:'City guide',s5:'Where to start',i6:'Buy art',s6:'Original work and editions',
      i7:'Commission',s7:'Murals, custom work and quotes',
      v: {
        today: { k: 'Agenda', t: 'What to see in Monterrey', d: 'Current art shows and events, with dates and venue.', c: 'See the agenda', cr: 'Photo: Rob' },
        map: { k: 'Map', t: 'Art by area', d: 'Pick a part of the city and see which art spaces are there.', c: 'Open the map', cr: 'Photo: Andrés Tsez' },
        artists: { k: 'Artists', t: 'Meet the people who make it', d: 'Their story, their technique, their studio and where to see their work.', c: 'See the profiles', cr: 'Mina Martins in her studio' },
        street: { k: 'Street art', t: 'Murals of the city', d: 'The first murals on record: who painted them, in what style and where they are.', c: 'Explore murals', cr: 'Mural: Greometría · Foto: @xnl.artecalle' },
        guide: { k: 'Guide', t: 'Not sure where to start?', d: 'This week, a day by area, murals and artists in one place.', c: 'Open the guide', cr: 'Photo: Palmira del Río' },
        buy: { k: 'Store', t: 'Take local art home', d: 'Original work and editions by Monterrey artists.', c: 'Go to the store', cr: 'Artwork: Ana Ahedo' },
        order: { k: 'Commission', t: 'Your idea, made by an artist', d: 'A mural or a custom piece: tell us what you want and get a quote.', c: 'Get started', cr: 'Mural: Eliezer Blanco' },
      }}
  };
  /* ruta en inglés de las páginas que la tienen; el resto se queda igual */
  const lp=(en,p)=>en?(p==='/'?'/en':'/en'+({'/murales':'/murals','/arte-por-encargo':'/custom-art','/descubre-monterrey':'/discover-monterrey'}[p]||p)):p;
  const path=(location.pathname.replace(/\/+$/,'')||'/').replace(/^\/en(?=\/)/,'');
  const curId=/^(\/en)?\/artistas/.test(path)?'artists':path.indexOf('/mty/arte-urbano')===0?'street':path.indexOf('/descubre-monterrey')===0||path.indexOf('/discover-monterrey')===0?'guide':path==='/mty'||path.indexOf('/mty/')===0?'today':'';
  /* imagen de cada entrada (igual que SiteMenu.tsx): fotos y obra ya publicadas y acreditadas, sin carteles que caduquen */
  const IMG={
    today: { img: '/landing-pool/foto-rob-5.jpg' },
    map: { img: '/landing-pool/foto-andres-tsez-2.jpg' },
    artists: { img: '/artistas/img/min-taller.jpg' },
    street: { img: '/mty/img/murales/greometria-puente-sn-b1-2-m.jpg' },
    guide: { img: '/landing-pool/foto-palmira-del-rio-1.jpg' },
    buy: { img: '/landing-pool/ahedo-49.jpg' },
    order: { img: '/murales/full/cuco-eliezer-1.jpg' },
  };
  /* celular y tableta: un icono de línea fijo por entrada en lugar de imagen. Mismos trazos que SiteMenu.tsx */
  const ICON={
    today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    map: '<path d="M12 21.5s-7-6.1-7-11.7a7 7 0 0 1 14 0c0 5.6-7 11.7-7 11.7z"/><circle cx="12" cy="9.8" r="2.5"/>',
    artists: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-.8 2-1.8 0-1.2-1.1-1.4-1.1-2.5 0-.9.8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3z"/><path d="M7.5 12h.01M9 8h.01M13 6.8h.01M16.8 9h.01"/>',
    street: '<rect x="6" y="10" width="9" height="11" rx="2"/><path d="M8.5 10V6.5h4V10M10.5 6.5v-3M6 14.5h9M16.500 4.500h.01M19.500 3h.01M19.500 6.500h.01M17 8.500h.01"/>',
    guide: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.200l-2.100 5.500-5.500 2.100 2.100-5.500z"/>',
    buy: '<path d="M5 8h14l-1 13H6zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>',
    order: '<path d="M4 20l1-4.500L16 4.500 19.500 8 8.500 19zM13.500 7l3.500 3.500"/>',
  };
  const WIDE=window.matchMedia('(min-width:960px)'); let curIts=null;
  function items(){
    const en=LANG==='en', t=TXT[LANG];
    const map=location.hash==='#mapa';
    return [
      {id:'today',group:t.g1,label:t.i1,sub:t.s1,href:'/mty'},
      {id:'map',label:t.i2,sub:t.s2,href:'/mty#mapa'},
      {id:'artists',label:t.i3,sub:t.s3,href:(LANG==='en'?'/en':'')+'/artistas'},
      {id:'street',label:t.i4,sub:t.s4,href:lp(en,'/mty/arte-urbano')},
      {id:'guide',label:t.i5,sub:t.s5,href:lp(en,'/descubre-monterrey')},
      {id:'buy',group:t.g2,label:t.i6,sub:t.s6,href:en?'/en/tienda/index.html':'/tienda/index.html'},
      {id:'order',label:t.i7,sub:t.s7,href:lp(en,'/murales')}
    ].map(it=>Object.assign(it,{current:it.id===(map&&curId==='today'?'map':curId),prev:Object.assign({},IMG[it.id],t.v[it.id])}));
  }
  const PIN='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  const CHEV='<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const nav=document.querySelector('.sh-top .nav, [data-cuco-menu]'); if(!nav)return;
  const btn=document.createElement('button'); btn.type='button'; btn.className='cl-menubtn'; btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-controls','site-menu');
  btn.innerHTML='<span class="cl-menuicon" aria-hidden="true"><i></i><i></i><i></i></span><span class="cl-menutxt"></span>';
  nav.appendChild(btn);
  const panel=document.createElement('div'); panel.id='site-menu'; panel.className='cl-menu'; panel.tabIndex=-1; panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true'); panel.setAttribute('aria-hidden','true');
  document.body.appendChild(panel);
  let open=false, lastFocus=null, rt=null;
  const esc2=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function label(){const x=open?TXT[LANG].close:TXT[LANG].menu;btn.querySelector('.cl-menutxt').textContent=x;btn.setAttribute('aria-label',x)}
  /* vista previa rotativa: opciones en /menu/previews.json (ahí se explica cómo agregar una). Misma lógica que menuPreviews.ts de la landing. */
  const KEY='cucoarts-menu-last'; let data=null, roundN=0;
  const getData=()=>data||(data=new Promise(res=>{
    const c=window.AbortController?new AbortController():null, to=setTimeout(()=>{if(c)c.abort()},2000);
    fetch('/menu/previews.json',c?{signal:c.signal}:{}).then(r=>r.ok?r.json():Promise.reject(new Error(String(r.status))))
      .then(j=>{clearTimeout(to);res(j.secciones||null)},()=>{clearTimeout(to);data=null;res(null)});
  }));
  const loadImg=u=>new Promise(res=>{const i=new Image();i.onload=()=>res(true);i.onerror=()=>res(false);i.src=u});
  const shuffle=a=>{const r=a.slice();for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const x=r[i];r[i]=r[j];r[j]=x}return r};
  /* solo en escritorio: una opción al azar por sección: nunca la anterior (si hay otra) ni una foto ya usada; solo descarga las elegidas */
  async function chooseRound(){
    const secs=await getData(); if(!secs)return {};
    let last={}; try{last=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
    const used=new Set(), out={};
    const tasks=Object.keys(secs).map(s=>{
      const list=shuffle(secs[s]).sort((a,b)=>Number(a.id===last[s])-Number(b.id===last[s]));
      const next=()=>{const i=list.findIndex(o=>!used.has(o.img)); if(i<0)return Promise.resolve();
        const o=list.splice(i,1)[0]; used.add(o.img); out[s]=o;
        return loadImg(o.img).then(ok=>{if(ok)return; delete out[s]; return next()})};
      return next();
    });
    await Promise.race([Promise.all(tasks),new Promise(r=>setTimeout(r,1800))]);
    const round=Object.assign({},out); Object.keys(round).forEach(s=>{last[s]=round[s].id});
    try{localStorage.setItem(KEY,JSON.stringify(last))}catch(e){}
    return round;
  }
  /* pinta en el menú ya dibujado la combinación de esta apertura (o las tarjetas fijas si no cargó) */
  function paint(its,round){
    const en=LANG==='en';
    its.forEach(it=>{
      const o=round[it.id], v=o?Object.assign({img:o.img,pos:o.pos,href:(en&&o.hrefEn)||o.href},o[LANG]):Object.assign({href:it.href},it.prev);
      const card=panel.querySelector('.cl-card[data-for="'+it.id+'"]');
      if(card){
        card.setAttribute('href',v.href);
        const im=card.querySelector('img'); if(im){im.style.objectPosition=v.pos||'';im.src=v.img}
        ['cr','k','t','d'].forEach(k=>{card.querySelector('.cl-card-'+k).textContent=v[k]});
        card.querySelector('.cl-card-c').textContent=v.c+' →';
      }
    });
    panel.classList.remove('is-wait');
  }
  /* en celular no se pide previews.json ni imágenes */
  function load(){
    if(!WIDE.matches||!curIts)return;
    const n=++roundN, its=curIts; panel.classList.add('is-wait');
    chooseRound().catch(()=>({})).then(r=>{if(n===roundN)paint(its,r)});
  }
  if(WIDE.addEventListener)WIDE.addEventListener('change',()=>{if(open)load()});
  function render(){
    LANG=leeLang();
    const t=TXT[LANG], its=items(), tab=open?0:-1;
    panel.setAttribute('aria-label',t.label);
    const list=its.map((it,i)=>(it.group?'<li class="cl-group" role="presentation">'+esc2(it.group)+'</li>':'')+'<li style="--i:'+i+'"><a class="cl-mi'+(it.current?' is-current':'')+'" data-id="'+it.id+'" href="'+esc2(it.href)+'"'+(it.ext?' rel="noopener"':'')+(it.current?' aria-current="page" title="'+esc2(t.here)+'"':'')+' tabindex="'+tab+'">'+
      '<span class="cl-mi-n">'+(it.current?'●':String(i+1).padStart(2,'0'))+'</span>'+
      '<span class="cl-mi-tx"><span class="cl-mi-t">'+esc2(it.label)+'</span><span class="cl-mi-s">'+esc2(it.sub)+'</span></span>'+
      '<span class="cl-mi-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+ICON[it.id]+'</svg></span>'+
      (it.badge?'<span class="cl-live cl-mi-b">'+esc2(it.badge)+'</span>':'')+'<span class="cl-mi-go" aria-hidden="true">'+(it.ext?'↗':'→')+'</span></a></li>').join('');
    const cards=its.map(it=>'<a class="cl-card" data-for="'+it.id+'" href="'+esc2(it.href)+'"'+(it.ext?' rel="noopener"':'')+' tabindex="-1" aria-hidden="true"><span class="cl-card-img"><img alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.add(\'is-empty\');this.style.display=\'none\'"><span class="cl-card-cr">'+esc2(it.prev.cr)+'</span></span>'+
      '<span class="cl-card-b"><span class="cl-card-k">'+esc2(it.prev.k)+'</span><span class="cl-card-t">'+esc2(it.prev.t)+'</span><span class="cl-card-d">'+esc2(it.prev.d)+'</span><span class="cl-card-c">'+esc2(it.prev.c)+' →</span></span></a>').join('');
    panel.innerHTML='<div class="cl-menu-in"><div class="cl-menu-top"><span class="cl-menu-logo" aria-hidden="true"></span>'+
      '<span class="cl-city-w"><span class="cl-city is-static" role="img" aria-label="Monterrey">'+PIN+'<span aria-hidden="true">MTY</span></span></span>'+
      '<button type="button" class="cl-menu-x" aria-label="'+esc2(t.close)+'"><span aria-hidden="true">✕</span></button></div>'+
      '<div class="cl-menu-body"><ol class="cl-menu-list">'+list+'</ol><div class="cl-menu-side" aria-hidden="true">'+cards+'</div></div>'+
      '<div class="cl-menu-foot"><div class="cl-foot-main"><a href="'+esc2(lp(LANG==='en','/')+'#vende')+'" tabindex="'+tab+'">'+esc2(t.sell)+' →</a><a href="/ripple/mty" tabindex="'+tab+'">'+esc2(t.ripple)+' →</a></div>'+
      '<div class="cl-foot-sub"><a href="/nosotros" tabindex="'+tab+'">'+(LANG==='en'?'About us':'Nosotros')+'</a><span>'+esc2(t.connect)+'</span><a href="mailto:hello@cucoarts.com" tabindex="'+tab+'">hello@cucoarts.com</a><a href="https://www.instagram.com/cucoarts/" target="_blank" rel="noopener noreferrer" tabindex="'+tab+'">Instagram ↗</a><button type="button" class="cl-copy" aria-live="polite" tabindex="'+tab+'">'+esc2(t.copy)+'</button></div></div></div>';
    panel.querySelector('.cl-menu-x').onclick=close;
    /* idioma y modo en celular (/sitio/cabecera.js) */
    if(window.CUCOCAB)CUCOCAB.prefs(panel,{tab:tab,redibuja:()=>{render();label()}});
    /* vista previa en escritorio: al pasar o enfocar una entrada se muestra su tarjeta; al abrir, la de la página actual (o Hoy) */
    const side=panel.querySelector('.cl-menu-side');
    function show(id){const has=side.querySelector('[data-for="'+id+'"]');side.querySelectorAll('.cl-card').forEach(c=>c.classList.toggle('is-on',!!has&&c.dataset.for===id));side.classList.toggle('is-none',!has)}
    panel.querySelectorAll('a.cl-mi').forEach(a=>{const id=a.dataset.id;a.addEventListener('mouseenter',()=>show(id));a.addEventListener('focus',()=>show(id))});
    show((its.find(it=>it.current)||its[0]).id);
    /* copia la dirección completa de esta página (con https://) para pegarla en WhatsApp y que salga la vista previa */
    const cp=panel.querySelector('.cl-copy'); if(cp)cp.onclick=async()=>{
      const link=location.origin+location.pathname;
      try{await navigator.clipboard.writeText(link)}catch(e){const ta=document.createElement('textarea');ta.value=link;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(e2){}document.body.removeChild(ta)}
      cp.textContent=t.copied; setTimeout(()=>{cp.textContent=t.copy},1800);
    };
    curIts=its; load();
    panel.querySelectorAll('a').forEach(a=>a.onclick=()=>{
      if(window.gtag)gtag('event','menu_click',{destino:a.getAttribute('href'),origen:location.pathname});
     /* mismo documento (solo cambia el #): no hay recarga, así que se cierra el menú */
     const u=new URL(a.getAttribute('href'),location.href);
     if(a.getAttribute('aria-current')==='page'||(u.origin===location.origin&&u.pathname===location.pathname))close()});
  }
  function setOpen(o){
    open=o; btn.classList.toggle('is-open',o); btn.setAttribute('aria-expanded',String(o)); panel.classList.toggle('is-open',o); panel.setAttribute('aria-hidden',String(!o)); label();
    panel.querySelectorAll('a.cl-mi,.cl-foot-main a,.cl-foot-sub a,.cl-foot-sub button,.cl-city,.cl-menu-x,.cu-pref').forEach(el=>el.tabIndex=o?0:-1);
    document.body.style.overflow=o?'hidden':'';
    clearTimeout(rt); panel.classList.remove('is-ready');
    if(o){rt=setTimeout(()=>panel.classList.add('is-ready'),1000);setTimeout(()=>panel.focus({preventScroll:true}),120)}
  }
  function close(){setOpen(false);if(lastFocus)btn.focus()}
  btn.onclick=()=>{
    if(!open){
      render(); lastFocus=btn;
      const r=btn.getBoundingClientRect();
      panel.style.setProperty('--ox',(r.left+r.width/2)+'px'); panel.style.setProperty('--oy',(r.top+r.height/2)+'px');
      requestAnimationFrame(()=>setOpen(true));
    } else close();
  };
  document.addEventListener('keydown',e=>{if(open&&e.key==='Escape'){e.preventDefault();close()}});
  window.addEventListener('orientationchange',()=>{if(open)close()});
  label();
  /* el botón sigue el idioma: se actualiza cuando cambia (el menú se vuelve a dibujar al abrir) */
  new MutationObserver(()=>{LANG=leeLang();label()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();

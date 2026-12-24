/* Pie de página de cucoarts.com para las páginas estáticas (perfiles, certificado, nosotros, expo, tienda y páginas por obra).
   En React es components/navigation/Footer.tsx + captura/CapturaContacto.tsx: si cambias uno, cambia el otro (mismos textos
   y casillas; si cambian las casillas, cambiar CONTACTO_VERSION en backend/lambda/requests). Estilos: pie.css.
   Uso: <script src="/sitio/pie.js" data-origen="tienda" data-en="footer.viejo" data-conserva="#id"></script>
   data-en = pie propio que se reemplaza · data-tras = elemento tras el cual va · data-conserva = lo que se rescata del pie viejo.
   La llave del servidor la pone el build (scripts/tienda-config.js); sin ella, el formulario avisa que no pudo guardar. */
(function(){
  if(window.CUCOPIE)return;
  const API=null/*__API__*/;
  const me=document.currentScript, r=document.documentElement;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('pie.css',me.src).href;document.head.appendChild(css);
  const MAIL='hello@cucoarts.com';
  const WA='https://wa.me/528120321492';
  const REDES=[['Instagram','https://www.instagram.com/cucoarts/','<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>'],['TikTok','https://www.tiktok.com/@cucoarts.mx','<path d="M14 3v12a4 4 0 1 1-4-4M14 3c.5 3 2.5 4.8 5 5"/>'],['YouTube','https://www.youtube.com/@cucoarts','<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>'],['Facebook','https://www.facebook.com/cucoarts','<path d="M15 3h-1a4 4 0 0 0-4 4v14M7 12h8"/>'],['X','https://x.com/cucoarts','<path d="M4 4l16 16M20 4L4 20"/>'],['LinkedIn','https://www.linkedin.com/company/cucoarts','<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 10v7M7.5 7h.01M12 17v-7M12 13c0-4 5-4 5 0v4"/>']];
  const T={
    es:{lema:['DEL NORTE','CON AMOR'],about:'Plataforma de descubrimiento artístico y cultural de Monterrey.',mail:'Correo',explore:'Explora',artists:'Artistas',agenda:'Agenda de arte',store:'Tienda',murals:'Murales',custom:'Obra por encargo',us:'Nosotros',help:'Compras y ayuda',ship:'Envíos',ret:'Devoluciones',terms:'Condiciones de compra',faq:'Preguntas frecuentes',contact:'Contacto',priv:'Aviso de privacidad',social:'Redes sociales',
      open:'Recibe novedades',hint:'Por correo o WhatsApp',lead:'Deja tu correo, tu WhatsApp o los dos.',correo:'Correo',correoPh:'tu@correo.com',wa:'WhatsApp',waPh:'81 1234 5678',waHelp:'10 dígitos si es de México; si no, con + y el código de tu país.',
      okc:'Acepto recibir por correo',okw:'Acepto recibir por WhatsApp',temas:'novedades de obra, promociones y eventos',send:'Suscribirme',sending:'Enviando…',baja:'Para mayores de 18 años. Te das de baja cuando quieras escribiendo a '+MAIL+' o respondiendo BAJA a nuestro mensaje.',privacy:'Aviso de privacidad',done:'¡Listo! Guardamos tu suscripción.',
      eContacto:'Escribe tu correo o tu WhatsApp.',eCorreo:'Revisa tu correo: parece incompleto.',eWa:'Revisa tu número: 10 dígitos, o + y el código de país.',eOkc:'Marca la casilla para escribirte por correo.',eOkw:'Marca la casilla para escribirte por WhatsApp.',eFc:'Escribe tu correo o desmarca la casilla.',eFw:'Escribe tu número o desmarca la casilla.',eLimite:'Hubo demasiados intentos. Inténtalo más tarde.',eEnvio:'No pudimos guardarlo. Inténtalo en un rato o escríbenos a '+MAIL+'.'},
    en:{lema:['FROM THE NORTH','WITH LOVE'],about:'Art and culture discovery platform from Monterrey.',mail:'Email',explore:'Explore',artists:'Artists',agenda:'Art calendar',store:'Store',murals:'Murals',custom:'Custom art',us:'About us',help:'Shopping and help',ship:'Shipping',ret:'Returns',terms:'Terms of sale',faq:'FAQ',contact:'Contact',priv:'Privacy notice',social:'Social media',
      open:'Get updates',hint:'By email or WhatsApp',lead:'Leave your email, your WhatsApp, or both.',correo:'Email',correoPh:'you@email.com',wa:'WhatsApp',waPh:'+1 512 555 0199',waHelp:'10 digits for Mexico; otherwise start with + and your country code.',
      okc:'I agree to receive by email',okw:'I agree to receive by WhatsApp',temas:'new artwork updates, promotions and events',send:'Subscribe',sending:'Sending…',baja:'For people 18 and older. Unsubscribe anytime by writing to '+MAIL+' or replying BAJA to our message.',privacy:'Privacy notice (Spanish)',done:'Done! Your subscription is saved.',
      eContacto:'Enter your email or your WhatsApp.',eCorreo:'Check your email: it looks incomplete.',eWa:'Check your number: 10 digits, or + and country code.',eOkc:'Tick the box so we can email you.',eOkw:'Tick the box so we can message you on WhatsApp.',eFc:'Enter your email or untick the box.',eFw:'Enter your number or untick the box.',eLimite:'Too many attempts. Please try again later.',eEnvio:'We could not save it. Try again in a bit or write to '+MAIL+'.'}};
  /* mismas reglas que el servidor (que es quien decide) */
  const correoOk=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&s.length<=200;
  function waOk(s){
    if(!/^\+?[\d\s().-]+$/.test(s))return false;
    let d=s.replace(/\D/g,'');
    if(!s.startsWith('+')){if(d.length===10)d='52'+d;else if(!/^521?\d{10}$/.test(d))return false}
    if(/^521\d{10}$/.test(d))d='52'+d.slice(3);
    if(d.startsWith('52')&&d.length!==12)return false;
    return d.length>=8&&d.length<=15&&d[0]!=='0';
  }
  const ancho=matchMedia('(min-width:761px)');
  let el=null, opts={}, lang='';
  const leeLang=()=>((opts.lang?opts.lang():r.lang)||'es').slice(0,2)==='en'?'en':'es';
  const grupos=()=>el.querySelectorAll('details').forEach(d=>{const s=d.querySelector('summary');d.open=ancho.matches;if(ancho.matches)s.tabIndex=-1;else s.removeAttribute('tabindex')});

  function pinta(){
    lang=leeLang(); const t=T[lang], home=lang==='en'?'/en':'/', tienda=lang==='en'?'/en/tienda':'/tienda', origen=opts.origen||'sitio';
    const a=(h,x)=>'<a href="'+h+'">'+x+'</a>';
    const grupo=(clase,titulo,enlaces)=>'<details'+(clase?' class="'+clase+'"':'')+'><summary><h2 class="cf-h">'+titulo+'</h2><i aria-hidden="true">+</i></summary><ul>'+enlaces.map(x=>'<li>'+a(x[0],x[1])+'</li>').join('')+'</ul></details>';
    const fuera=' target="_blank" rel="noopener noreferrer"';
    const campo=(k,tipo,label,ph,max,ok,ayuda)=>'<div class="cc-field"><label class="cc-label" for="cc-'+k+'">'+label+'</label><input id="cc-'+k+'" name="'+k+'" type="'+tipo+'" inputmode="'+tipo+'" autocomplete="'+tipo+'" maxlength="'+max+'" placeholder="'+ph+'"'+(ayuda?' aria-describedby="cc-wahelp"':'')+'>'+
      (ayuda?'<p class="cc-help" id="cc-wahelp">'+ayuda+'</p>':'')+'<p class="cc-err" data-e="'+k+'" role="alert" hidden></p><label class="cc-check"><input type="checkbox" name="ok_'+k+'"><span>'+ok+' '+t.temas+'.</span></label><p class="cc-err" data-e="ok_'+k+'" role="alert" hidden></p></div>';
    const extra=el.querySelector('.cf-extra');
    el.lang=lang;
    el.innerHTML='<div class="cf-in"><section class="cc" aria-label="'+t.open+'"><button type="button" class="cc-toggle" aria-expanded="false" aria-controls="cc-panel"><span><strong>'+t.open+'</strong><small>'+t.hint+'</small></span><i aria-hidden="true">+</i></button>'+
      '<div id="cc-panel" class="cc-panel" hidden><form novalidate><p class="cc-lead">'+t.lead+'</p><div class="cc-grid">'+
      campo('correo','email',t.correo,t.correoPh,200,t.okc)+campo('whatsapp','tel',t.wa,t.waPh,25,t.okw,t.waHelp)+
      '</div><div class="cc-hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div><p class="cc-err" data-e="general" role="alert" hidden></p><button type="submit" class="cc-send">'+t.send+'</button><p class="cc-fine">'+t.baja+' <a href="/privacidad" target="_blank" rel="noopener noreferrer">'+t.privacy+'</a></p></form></div></section>'+
      '<div class="top"><div class="id"><div class="firma fc"><a class="cf-logo" href="'+home+'"><span class="cf-sr">CUCO ARTS</span></a><div><p class="lema">'+t.lema[0]+'<br><em>'+t.lema[1]+'</em></p><span class="puntos" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span></div></div><p class="cf-about">'+t.about+'</p>'+
      '<div class="hablar"><a class="btn wa" href="'+WA+'"'+fuera+'>WhatsApp</a><a class="btn" href="mailto:'+MAIL+'">'+t.mail+'</a></div></div>'+
      grupo('explora',t.explore,[[(lang==='en'?'/en':'')+'/artistas',t.artists],['/mty',t.agenda],[tienda+'/index.html',t.store],[lang==='en'?'/en/murals':'/murales',t.murals],[lang==='en'?'/en/custom-art':'/arte-por-encargo',t.custom],['/nosotros',t.us]])+
      grupo('',t.help,[[tienda+'/envios.html',t.ship],[tienda+'/devoluciones.html',t.ret],[tienda+'/condiciones.html',t.terms],[tienda+'/preguntas.html',t.faq],[tienda+'/contacto.html',t.contact]])+
      '</div><div class="redes" role="group" aria-label="'+t.social+'">'+REDES.map(x=>'<a href="'+x[1]+'"'+fuera+' aria-label="'+x[0]+'" title="'+x[0]+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+x[2]+'</svg></a>').join('')+'</div>'+
      '<div class="cf-legal"><span>© '+new Date().getFullYear()+' CUCO Cultural Collective México, S. de R.L. de C.V. · Monterrey, N.L.</span>'+a(origen==='tienda'?tienda+'/privacidad.html':'/privacidad',t.priv)+'</div></div>';
    if(extra)el.querySelector('.cf-in').appendChild(extra);
    el.querySelectorAll('summary').forEach(s=>s.onclick=e=>{if(ancho.matches)e.preventDefault()});
    grupos(); captura(t,origen);
  }
  function captura(t,origen){
    const tog=el.querySelector('.cc-toggle'), panel=el.querySelector('.cc-panel'), f=panel.querySelector('form');
    tog.onclick=()=>{panel.hidden=!panel.hidden;tog.setAttribute('aria-expanded',String(!panel.hidden));tog.querySelector('i').textContent=panel.hidden?'+':'−'};
    const error=(k,msg)=>{const p=f.querySelector('[data-e="'+k+'"]');p.textContent=msg||'';p.hidden=!msg;const i=f.elements.namedItem(k);if(i)i.setAttribute('aria-invalid',String(!!msg))};
    let enviando=false;
    f.onsubmit=async e=>{
      e.preventDefault(); if(enviando)return;
      const v=k=>f.elements.namedItem(k).value.trim(), ok=k=>f.elements.namedItem('ok_'+k).checked, E={};
      [['correo',correoOk,t.eCorreo,t.eOkc,t.eFc],['whatsapp',waOk,t.eWa,t.eOkw,t.eFw]].forEach(([k,vale,mal,sinOk,falta])=>{
        const x=v(k); if(x&&!vale(x))E[k]=mal;else if(x&&!ok(k))E['ok_'+k]=sinOk;else if(!x&&ok(k))E[k]=falta});
      if(!Object.keys(E).length&&!v('correo')&&!v('whatsapp'))E.general=t.eContacto;
      ['correo','ok_correo','whatsapp','ok_whatsapp','general'].forEach(k=>error(k,E[k]));
      const primero=['correo','ok_correo','whatsapp','ok_whatsapp','general'].find(k=>E[k]);
      if(primero){f.elements.namedItem(primero==='general'?'correo':primero).focus();return}
      const b=f.querySelector('.cc-send'); enviando=true;b.disabled=true;b.textContent=t.sending;
      try{
        if(!API)throw new Error('sin endpoint');
        const res=await fetch(API.base.replace(/\/?$/,'/')+'requests',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':API.key},body:JSON.stringify({type:'contacto',lang,website:f.elements.namedItem('website').value,
          values:{correo:v('correo'),ok_correo:ok('correo')?'on':'',whatsapp:v('whatsapp'),ok_whatsapp:ok('whatsapp')?'on':'',temas:'obra,eventos',origen}})});
        const j=await res.json().catch(()=>({})); if(!res.ok||!j.ok)throw new Error(j.error||'http '+res.status);
        panel.innerHTML='<p class="cc-done" role="status">'+t.done+'</p>';
      }catch(x){enviando=false;b.disabled=false;b.textContent=t.send;error('general',x.message==='limite'?t.eLimite:t.eEnvio)}
    };
  }
  /* crea el pie una vez y lo coloca; si la página se redibuja y lo quita, vuelve a ponerlo (conserva lo escrito) */
  function montar(o){
    const nuevo=!el;
    if(nuevo){opts=o;el=document.createElement('footer');el.className='cf cf2'+(o.aire?' cf-aire':'')}
    if(!el.isConnected){
      const ancla=o.en||o.tras;
      if(ancla)ancla.after(el);else document.body.appendChild(el);
    }
    if(o.conserva){const x=document.querySelector(o.conserva);if(x&&!el.contains(x)){let c=el.querySelector('.cf-extra');if(!c){c=document.createElement('div');c.className='cf-extra'}c.appendChild(x);(el.querySelector('.cf-in')||el).appendChild(c)}}
    if(o.en&&o.en!==el)o.en.remove();
    if(nuevo){
      pinta();
      new MutationObserver(()=>{if(leeLang()!==lang)pinta()}).observe(r,{attributes:true,attributeFilter:['lang']});
      ancho.addEventListener?.('change',grupos);
    }
  }
  window.CUCOPIE={montar};
  const d=me.dataset;
  if(d.origen){
    const en=d.en?document.querySelector(d.en):null, tras=d.tras?document.querySelector(d.tras):null;
    montar({origen:d.origen,en,tras,conserva:d.conserva,aire:d.origen==='tienda'});
  }
})();

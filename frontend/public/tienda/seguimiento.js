/* Seguimiento de la obra para quien compra. Entra con un enlace privado; el servidor nunca manda dirección, teléfono ni correo completos.
   Los pasos después del pago los marca CUCO ARTS a mano: no es rastreo de paquetería. */
window.Seguimiento=(function(){
"use strict";
const API=window.TIENDA_API;
const main_={el:null};
let turno=0, reloj=null, previo=null, firma="";
const {tr,dato}=I18N;
/* nombre de la entrega: en inglés sale del método */
const ENVIO_EN={domicilio:"Home delivery, Monterrey area",domicilio_350:"Home delivery to Juárez, García or Santiago",economico:"Economy shipping within Mexico",nacional:"DHL shipping within Mexico",recoger:"Pick up from the artist",punto:"Agreed meeting point",playera_local:"T-shirt home delivery, Monterrey area",playera_nacional:"T-shirt shipping within Mexico",internacional:"Shipping to the United States, European Union or Japan"};
const entrega=e=>(I18N.en&&ENVIO_EN[e.metodo])||e.nombre;
/* los pasos llegan en español; la llave del diccionario es ese mismo texto */
const nombrePaso=p=>tr(p.titulo);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mxn=n=>"$"+n.toLocaleString("en-US")+" MXN";
const cuando=iso=>new Date(iso).toLocaleString(I18N.local,{timeZone:"America/Monterrey",day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"});
const TITULOS={pendiente_pago:"Esperando tu pago",pendiente_transferencia:"Tu obra está apartada",pagado:"Ya recibimos tu pago",preparando:"Estamos preparando tu obra",empacada:"Tu obra ya está empacada",enviado:"Tu obra salió",en_camino:"Tu obra va en camino",listo_recoger:"Tu obra te espera",entregado:"Tu obra ya está en casa",cancelado:"Pedido cancelado",reembolsado:"Pedido reembolsado",expirado:"El pago no se completó",revisar:"Estamos revisando tu pedido"};
const FIN=["entregado","cancelado","reembolsado","expirado"];
const NOTAS={pendiente_transferencia:"Falta tu transferencia. Cuando la confirmemos, te avisamos por correo.",pagado:"El siguiente paso es prepararla.",preparando:"La revisamos y la dejamos lista para empacar.",empacada:"Protegida y lista para salir.",enviado:"Ya la entregamos para su envío.",en_camino:"Va hacia ti.",listo_recoger:"Te escribimos para acordar lugar y hora.",entregado:"Gracias por apoyar arte local.",pendiente_pago:"En cuanto el cobrador confirme, avanzamos.",revisar:"Te escribimos por correo.",expirado:"No se hizo ningún cargo.",cancelado:"Si hubo cargo, te escribimos sobre tu pago.",reembolsado:"Registramos el reembolso de tu pedido."};

function detiene(){turno++;clearTimeout(reloj);reloj=null;previo=null;firma=""}

function dinero(d){
  if(!d.cobrado||["cancelado","reembolsado"].includes(d.estado))return"";
  const e=d.envio;
  const t=e.porConfirmar?tr("Falta confirmar el costo final del envío; te escribimos por correo."):e.falta>0?tr("El envío final es {f}: faltan {d} por cubrir.",{f:mxn(e.final),d:mxn(e.falta)}):"";
  return t?`<p class="seg-falta">${t}</p>`:"";
}
function banco(t,modo){
  if(!t)return"";
  return `<div class="seg-caja seg-banco"><h2>${tr("Datos para transferir")}</h2>${modo==="real"?"":`<p><b>${tr("Tienda en prueba: todavía no transfieras dinero.")}</b></p>`}<p class="mono">${t.lineas.map(esc).join("<br>")}<br>${tr("Concepto:")} <b>${esc(t.concepto)}</b><br>${tr("Monto:")} <b>${mxn(t.total)}</b></p>
   <p>${esc(tr("Responde el correo con tu comprobante antes del {f}.",{f:cuando(t.hasta*1000).replace(/\.$/,"")}))}</p></div>`;
}
function marco(m){
  if(!m)return"";
  return `<p class="mono">${m.estado==="por_cotizar"?tr("Enmarcado: por cotizar (no se ha cobrado)"):tr(m.estado==="cotizado"?"Enmarcado: {p}, por confirmar":"Enmarcado: {p}, pagado",{p:mxn(m.precio)})}</p>`;
}
function guia(g){
  if(!g)return"";
  return `<div class="seg-caja"><h2>${tr("Guía de envío")}</h2><p class="mono">${esc([g.paqueteria,g.numero].filter(Boolean).join(" · "))}</p>${g.url&&/^https:\/\//.test(g.url)?`<a class="pill" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${tr("Rastrear en la paquetería")}</a>`:""}</div>`;
}

function pinta(main,d,extra){
  const obras=window.CUCO.obras, i=d.pasos.reduce((u,p,n)=>p.fecha?n:u,0);
  const cerrado=["cancelado","reembolsado","expirado","revisar"].includes(d.estado);
  /* en un pedido cerrado solo se muestra lo que sí pasó, y el cierre */
  const pasos=cerrado?d.pasos.filter(p=>p.fecha).concat({id:d.estado,titulo:TITULOS[d.estado],fecha:d.cerrado}):d.pasos;
  const actual=cerrado?pasos.length-1:i;
  const paso=(p,n)=>{
    const clase=n<actual?"hecho":n===actual?"actual":"falta";
    return `<li class="${clase}"${n===actual?' aria-current="step"':""}><span class="nodo"${n===actual&&!cerrado?"":' aria-hidden="true"'}>${n===actual&&!cerrado?Pajarito.html():""}</span>
     <div><b>${esc(nombrePaso(p))}</b><span class="mono">${p.fecha?esc(cuando(p.fecha)):n<=actual?"":tr("Pendiente")}</span>${n===actual&&NOTAS[d.estado]?`<p>${tr(NOTAS[d.estado])}</p>`:""}<span class="sr">${n<actual?tr("Completado"):n===actual?tr("Paso actual"):""}</span></div></li>`;
  };
  const foco=main.contains(document.activeElement)?document.activeElement.dataset.f:null;
  main.innerHTML=`${extra||""}<div class="cabeza seg-cabeza"><h1>${tr(TITULOS[d.estado]||"Tu pedido")}</h1><p class="mono mut">${tr("Pedido")} ${esc(d.pedido)}${d.nombre?" · "+tr("para {n}",{n:esc(d.nombre)}):""}</p><p class="sr" role="status">${tr(TITULOS[d.estado]||"")}</p></div>
  <div class="seg">
   <div><ol class="ruta${cerrado?" cerrada":""}">${pasos.map(paso).join("")}</ol>
    <p class="mono mut centro">${tr("Actualizamos estos pasos nosotros; no es rastreo en vivo del paquete.")}</p></div>
   <div class="seg-lado">
    ${banco(d.transferencia,d.modo)}
    <ul class="seg-obras">${d.items.map(x=>{const o=obras.find(o=>o.h===x.h),u=o&&o.imgs[0]&&o.imgs[0].u;return `<li><a href="#/obra/${esc(x.h)}">${u?`<img src="${esc(Foto.url(u,400))}" alt="">`:""}<span><b>${esc(x.titulo)}</b><span class="mut">${esc(dato(x.artistaNombre))}${x.talla?" · "+tr("Talla {t}",{t:esc(x.talla)}):""}${x.q>1?" · x"+x.q:""}</span>${x.sobrePedido?`<span class="sobre">${tr("Sobre pedido · 10 días hábiles")}</span>`:""}</span></a></li>`}).join("")}</ul>
    <div class="seg-caja"><h2>${tr("Entrega")}</h2><p>${esc(entrega(d.envio))}</p><p class="mono">${tr("Pagado: {m}",{m:d.cobrado?mxn(d.total):tr("aún no")})}</p>${marco(d.enmarcado)}${dinero(d)}${d.correo?`<p class="mono mut">${tr("Avisos a {c}",{c:esc(d.correo)})}</p>`:""}</div>
    ${guia(d.guia)}
    <p class="centro"><a class="liga-a" href="mailto:hello@cucoarts.com?subject=${encodeURIComponent(tr("Pedido")+" "+d.pedido)}">${tr("¿Dudas? Escríbenos")}</a></p>
    <p class="mono mut centro seg-credito">${tr("Pajarito: ilustración de")} <a href="#/artista/correoppola">Correoppola</a> × CUCO ARTS</p>
   </div>
  </div>`;
  /* el pajarito camina desde el paso anterior solo cuando hubo avance */
  const p=main.querySelector(".pajaro"),li=main.querySelectorAll(".ruta li");
  if(p&&actual>0&&previo!==actual&&!matchMedia("(prefers-reduced-motion:reduce)").matches&&p.animate){
    const de=li[previo??actual-1];
    if(de)p.animate([{transform:`translateY(${de.offsetTop-li[actual].offsetTop}px)`},{transform:"translateY(0)"}],{duration:1100,easing:"cubic-bezier(.45,0,.25,1)"});
  }
  previo=actual;
  if(foco)main.querySelector(`[data-f="${foco}"]`)?.focus({preventScroll:true});
}

/* ---------- vista de ejemplo, para revisar el diseño sin comprar ---------- */
let ej={metodo:"domicilio",paso:3};
function ejemplo(main){
  const local=ej.metodo==="recoger";
  const ids=local?["pagado","preparando","empacada","listo_recoger","entregado"]:["pagado","preparando","empacada","enviado","en_camino","entregado"];
  const nombres={pagado:"Pago recibido",preparando:"Preparando tu obra",empacada:"Obra empacada",enviado:"Envío realizado",en_camino:"En camino",listo_recoger:"Lista para recoger",entregado:"Entregada"};
  const n=Math.min(ej.paso,ids.length), o=window.CUCO.obras.find(o=>o.disp&&o.imgs[0]), t=Date.parse("2026-12-10T17:00:00Z");
  const estado=ej.paso<0?"cancelado":n===0?"pendiente_pago":ids[n-1];
  const pasos=[{id:"pedido",titulo:"Pedido hecho",fecha:new Date(t).toISOString()}].concat(ids.map((id,k)=>({id,titulo:nombres[id],fecha:(ej.paso<0?k<1:k<n)?new Date(t+(k+1)*86400000).toISOString():null})));
  const b=(f,t,on)=>`<button type="button" class="pill" data-f="${f}" aria-pressed="${on}">${tr(t)}</button>`;
  pinta(main,{pedido:"EJEMPLO",estado,pasos,cobrado:n>0||ej.paso<0,cerrado:new Date(t+2*86400000).toISOString(),total:o.precio+(local?0:650),
    items:[{h:o.h,q:1,titulo:o.t,artistaNombre:window.CUCO.artistas[o.a].nombre}],
    envio:{metodo:ej.metodo,nombre:local?"Recoger con el artista (área metropolitana de Monterrey)":"Envío nacional por DHL",porConfirmar:false,falta:0},
    guia:!local&&n>=4?{paqueteria:"DHL ("+tr("Ejemplo")+")",numero:"0000000000",url:""}:null,nombre:tr("Nombre"),correo:"no***@e***.com"},
    `<div class="seg-ejemplo"><p class="mono"><b>${tr("Ejemplo")}</b> ${tr("con datos inventados: toca para ver cada estado.")}</p><div>${b("avanza","Avanzar un paso",false)}${b("metodo",local?"Ver con envío":"Ver para recoger",false)}${b("cancela","Ver cancelado",ej.paso<0)}</div></div>`);
  main.querySelector('[data-f="avanza"]').onclick=()=>{ej.paso=ej.paso<0||ej.paso>=ids.length?0:ej.paso+1;ejemplo(main)};
  main.querySelector('[data-f="metodo"]').onclick=()=>{ej={metodo:local?"domicilio":"recoger",paso:Math.max(ej.paso,0)};previo=null;ejemplo(main)};
  main.querySelector('[data-f="cancela"]').onclick=()=>{ej.paso=-1;ejemplo(main)};
}

async function vista(main,token){
  detiene();const yo=turno;main_.el=main;
  if(token==="ejemplo"){ejemplo(main);return}
  main.innerHTML=`<p class="vacio" role="status">${tr("Buscando tu pedido…")}</p>`;
  const trae=async()=>{
    if(yo!==turno)return;
    let d=null,no=false;
    try{const r=await fetch(API+"/seguimiento",{method:"POST",headers:{"Content-Type":"application/json",...(window.TIENDA_KEY?{"X-Api-Key":window.TIENDA_KEY}:{})},body:JSON.stringify({t:token})});no=r.status===404;const j=await r.json();if(j.ok)d=j}catch(e){}
    if(yo!==turno)return;
    if(d){const f=JSON.stringify(d);if(f!==firma){firma=f;pinta(main,d)}if(FIN.includes(d.estado))return}
    else if(no){main.innerHTML=`<div class="cabeza"><h1>${tr("No encontramos ese pedido")}</h1><p>${tr("Revisa que el enlace esté completo o escríbenos a hello@cucoarts.com.")}</p></div>`;return}
    else if(!firma)main.innerHTML=`<p class="vacio" role="alert">${tr("No pudimos consultar tu pedido. Volvemos a intentar en un momento.")}</p>`;
    reloj=setTimeout(function otra(){document.hidden?reloj=setTimeout(otra,20000):trae()},20000);
  };
  await trae();
}
return{vista,detiene};
})();

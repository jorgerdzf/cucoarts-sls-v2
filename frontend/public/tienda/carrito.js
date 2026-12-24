/* Carrito y pago (fase 3). Solo se activa si el servidor define window.TIENDA_API; sin él, el prototipo se comporta igual que antes.
   El navegador guarda únicamente qué obras y cuántas: precios, envío y disponibilidad los dice siempre el servidor. Aquí no hay datos de tarjeta. */
window.Carrito=(function(){
"use strict";
const API=window.TIENDA_API;
const C={activo:false};
const {tr,dato}=I18N;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mxn=n=>"$"+n.toLocaleString("en-US")+" MXN";
/* nombre y nota de cada entrega: el servidor manda los dos idiomas */
const envioDe=(id,def)=>{const e=((estado&&estado.envios)||[]).find(x=>x.id===id);return e?{nombre:I18N.en?e.nombreEn||e.nombre:e.nombre,nota:I18N.en?e.notaEn||e.nota:e.nota}:{nombre:def,nota:""}};
/* con algo sobre pedido, la cotización trae la nota con su plazo */
const notaDe=(c,id)=>{const n=c.notas&&c.notas[id];return n?I18N.en?n.notaEn:n.nota:envioDe(id).nota};
const lee=(k,def)=>{try{return JSON.parse(localStorage.getItem(k))??def}catch(e){return def}};
const pon=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let items=lee("cucoarts-carrito",[]), pend=lee("cucoarts-pago",null), envio=lee("cucoarts-envio","domicilio");
if(!Array.isArray(items))items=[];
let obras=new Map(), estado=null, turno=0;

async function api(ruta,cuerpo){
  const r=await fetch(API+ruta,{...(cuerpo?{method:"POST",body:JSON.stringify(cuerpo)}:{}),headers:{...(cuerpo?{"Content-Type":"application/json"}:{}),...(window.TIENDA_KEY?{"X-Api-Key":window.TIENDA_KEY}:{})}});
  const j=await r.json().catch(()=>({ok:false,error:"interno"}));
  if(!j.ok)throw Object.assign(new Error(j.error),{datos:j});
  return j;
}
const guarda=()=>{pon("cucoarts-carrito",items);insignia()};
/* una línea del carrito es obra y, en playeras, talla */
const clave=i=>i.h+(i.talla?"|"+i.talla:"");
const enCarrito=(h,t)=>items.find(i=>i.h===h&&(i.talla||"")===(t||""));
const hayTalla=(o,t)=>o.sobrePedido?Object.prototype.hasOwnProperty.call(o.tallas,t):o.tallas[t]>0;
const sobre=l=>l.sobrePedido?`<small class="sobre">${tr("Sobre pedido · 10 días hábiles")}</small>`:"";
/* la talla marcada en la ficha; antes de pintarla, la única que quede */
const tallaDe=o=>{if(!o||!o.tallas)return"";const m=document.querySelector("#contenido input[name=talla]:checked");if(m)return m.value;
  if(document.querySelector("#contenido input[name=talla]"))return"";const hay=Object.keys(o.tallas).filter(t=>hayTalla(o,t));return hay.length===1?hay[0]:""};
const mio=h=>!!(pend&&pend.items&&pend.items.includes(h)&&pend.expira*1000>Date.now());
const unidades=o=>o.catalogo.disp?Math.max(1,o.catalogo.stock||1):0;

/* la disponibilidad en vivo se aplica sobre el catálogo publicado */
function aplica(disp){
  obras.forEach(o=>{
    const d=disp[o.h];
    o.disp=d?d.libres>0:o.catalogo.disp;
    o.stock=d?d.libres:o.catalogo.stock;
    o.apartada=!!d&&d.estado==="reservada";
    if(o.catalogo.tallas)o.tallas=d&&d.tallas?d.tallas:o.catalogo.tallas;
  });
}
async function refresca(){estado=await api("/estado");aplica(estado.disponibilidad)}

C.iniciar=async function(lista){
  if(!API)return;
  lista.forEach(o=>{o.catalogo={disp:o.disp,stock:o.stock,tallas:o.tallas};obras.set(o.h,o)});
  items=items.filter(i=>{const o=obras.get(i.h);return o&&!o.ubic&&(!o.tallas||Object.prototype.hasOwnProperty.call(o.tallas,i.talla||""))});
  try{await refresca()}catch(e){return}
  C.activo=true;
  const pie=document.getElementById("corte");
  if(pie&&!real())pie.textContent=tr("Tienda de prueba · {a}",{a:avisoModo()});
  insignia();
};
/* los botones de cuenta y carrito los pone /sitio/cabecera.js */
function insignia(){window.CUCOCAB&&CUCOCAB.pinta(items.reduce((s,i)=>s+i.q,0))}
const real=()=>!!estado&&estado.modo==="real";   /* cobros de verdad: sin avisos de prueba */
const avisoModo=()=>tr(estado&&estado.modo==="simulado"?"Pago simulado local: no es Stripe y no se cobra nada.":"Stripe en modo de prueba: no se hacen cobros reales.");

/* lada entre paréntesis: 2 dígitos en Monterrey, CDMX y Guadalajara; 3 en el resto de México. Otros países se dejan como se escriben. */
const telBonito=v=>{let d=v.replace(/\D/g,"");const mas=v.trim().startsWith("+");
  if(mas&&!d.startsWith("52"))return v.trim();
  if(d.length>10&&d.startsWith("52"))d=d.slice(-10);
  if(d.length!==10)return v.trim();
  const n=/^(81|55|56|33)/.test(d)?2:3;
  return `(${d.slice(0,n)}) ${d.slice(n,6)}-${d.slice(6)}`};

/* ---------- botones de la ficha ---------- */
const botonAgregar=h=>enCarrito(h,tallaDe(obras.get(h)))?`<a class="pill ancho" href="#/carrito">${tr("En tu carrito · ver")}</a>`:`<button type="button" class="pill ancho" data-agregar="${esc(h)}">${tr("Agregar al carrito")}</button>`;
C.botones=o=>`<div class="vendido"><button type="button" class="comprar" id="bComprar" data-comprar="${esc(o.h)}">${tr("Comprar")}</button>${botonAgregar(o.h)}</div>
  <p class="nota mono mut">${tr("Pago con tarjeta en la página del cobrador")}</p>`;
C.botonFijo=o=>`<button type="button" class="comprar" data-comprar="${esc(o.h)}">${tr("Comprar")}</button>`;
C.miPago=h=>C.activo&&mio(h);

/* false = falta elegir talla (o ya no hay de esa) */
function agrega(h){
  const o=obras.get(h);if(!o||!o.disp||o.ubic)return false;
  const talla=tallaDe(o);
  if(o.tallas&&!hayTalla(o,talla)){
    const n=document.getElementById("tallaEstado");
    if(n){n.textContent=tr("Elige tu talla");n.classList.add("falta-talla");n.closest("fieldset").scrollIntoView({block:"center"});document.querySelector("#contenido input[name=talla]:enabled")?.focus({preventScroll:true})}
    return false;
  }
  if(!enCarrito(h,talla)){items.push({h,q:1,...(talla?{talla}:{})});guarda()}
  return true;
}
document.addEventListener("change",e=>{
  if(e.target.name!=="talla")return;
  document.getElementById("tallaEstado")?.classList.remove("falta-talla");
  const v=document.querySelector("#contenido .info .vendido"),h=v?.querySelector("#bComprar")?.dataset.comprar;
  if(h)v.lastElementChild.outerHTML=botonAgregar(h);
});
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-agregar]"),b=e.target.closest("[data-comprar]");
  if(a){
    if(!agrega(a.dataset.agregar))return;
    a.outerHTML=botonAgregar(a.dataset.agregar);
    document.querySelector("#contenido .info a.pill.ancho")?.focus({preventScroll:true});
    anuncia(tr("Agregada a tu carrito"));
  }else if(b){if(agrega(b.dataset.comprar))location.hash="#/carrito"}
});
function anuncia(t){
  let n=document.getElementById("anuncio");
  if(!n){n=document.createElement("p");n.id="anuncio";n.className="sr";n.setAttribute("role","status");document.body.append(n)}
  n.textContent="";setTimeout(()=>n.textContent=t,50);
}

/* ---------- vista de carrito ---------- */
const ERRORES={no_disponible:"Alguien más está pagando o ya compró una de tus piezas. Quítala para continuar.",limite:"Hubo demasiados intentos seguidos. Espera un rato y vuelve a probar.",cobrador:"El cobrador no respondió. No se hizo ningún cargo; inténtalo de nuevo.",cantidad:"No hay tantas unidades disponibles.",cotizar_envio:"Una de tus piezas necesita cotizar su envío antes de cobrarse. Quítala para continuar."};
const texto=e=>tr(ERRORES[e.message]||"No se pudo completar. No se hizo ningún cargo; inténtalo de nuevo.");
const vacio=()=>`<p class="vacio">${tr("Tu carrito está vacío.")}</p><div class="mas"><a class="pill" href="#/">${tr("Ver las obras")}</a></div>`;
const linea=l=>{
  const o=obras.get(l.h),falta=l.libres<l.q,max=Math.min(l.libres,20);
  return `<li class="linea${falta?" falta":""}"><a class="marco-img" href="#/obra/${esc(l.h)}" tabindex="-1" aria-hidden="true">${o.imgs[0]?`<img src="${esc(Foto.url(o.imgs[0].u,200))}" alt="">`:""}</a>
   <div><h2><a href="#/obra/${esc(l.h)}">${esc(l.titulo)}</a></h2><span class="autor mut">${esc(dato(l.artistaNombre))}${l.talla?" · "+tr("Talla {t}",{t:esc(l.talla)}):""}</span>
    <span class="precio-l mono">${mxn(l.precio*l.q)}</span>${sobre(l)}
    ${falta?`<p class="aviso">${l.estado==="reservada"?tr("Apartada en este momento"):l.libres>0?tr("Solo quedan {n}",{n:l.libres}):tr("Ya encontró casa")}</p>`:""}
    <div class="linea-acc">${max>1?`<label>${tr("Cantidad")} <select data-q="${esc(clave(l))}">${Array.from({length:max},(_,i)=>`<option${i+1===l.q?" selected":""}>${i+1}</option>`).join("")}</select></label>`:""}
    <button type="button" class="liga" data-quitar="${esc(clave(l))}" aria-label="${esc(tr("Quitar {t}",{t:l.titulo+(l.talla?" "+l.talla:"")}))}">${tr("Quitar")}</button></div>
    ${enmarcable(o)?`<label class="enmarcar"><input type="checkbox" data-marco="${esc(l.h)}"${enCarrito(l.h,l.talla)?.marco?" checked":""}><span>${tr("Quiero enmarcarla")}<small class="mono mut">${tr("Te cotizamos y se cobra aparte, solo si la apruebas.")}${(estado.economicas||[]).includes(l.h)?tr(" Fuera del área de Monterrey, el envío pasa de $250 a $650."):""}</small></span></label>`:""}</div></li>`;
};
/* sin marco incluido y que se pueda enmarcar (no escultura, relieve ni objeto) */
const enmarcable=o=>!o.tallas&&o.marco!=="incluido"&&!/escultura|relieve|objeto|acero/i.test(o.tecnica||"");
const horaDe=s=>new Date(s*1000).toLocaleTimeString(I18N.local,{hour:"numeric",minute:"2-digit"});

/* cotiza en el servidor; con destino, además dice qué entregas existen para ese lugar */
async function cotiza(destino){
  const c=await api("/cotizar",{items,envio,destino,anterior:pend&&{pedido:pend.pedido,token:pend.token}});
  if(c.envio.metodo){envio=c.envio.metodo;pon("cucoarts-envio",envio)}
  return c;
}
/* carga el carrito para carrito y compra; devuelve null si ya pintó el error o cambió la vista */
async function cargaCarrito(main,yo,cab,destino){
  if(pend&&pend.expira*1000<Date.now()){pend=null;pon("cucoarts-pago",null)}
  if(!items.length)return{vacio:true};
  try{
    const c=await cotiza(destino);
    if(yo!==turno)return null;
    if(pend&&!c.pendiente){pend=null;pon("cucoarts-pago",null)}   /* el servidor ya la liberó */
    return c;
  }catch(e){
    if(yo!==turno)return null;
    if(e.message==="cotizar_envio"||e.message==="talla"){const fuera=(e.datos&&e.datos.items)||[];items=items.filter(i=>!fuera.includes(i.h));guarda();if(fuera.length)return cargaCarrito(main,yo,cab,destino)}
    if(e.message==="obra_desconocida"||e.message==="cantidad"){items=[];guarda();return{vacio:true,aviso:tr("El catálogo cambió y vaciamos tu carrito.")}}
    main.innerHTML=cab+`<p class="vacio" role="alert">${tr("No pudimos consultar el carrito. Recarga para intentar de nuevo.")}</p>`;return null;
  }
}
const pendienteHtml=()=>pend?`<div class="pendiente"><p><b>${tr("Tienes un pago sin terminar.")}</b> ${tr("Tus piezas siguen apartadas hasta las {h}.",{h:horaDe(pend.expira).replace(/\.$/,"")})}</p><button type="button" class="pill" id="bLiberar">${tr("Liberar las piezas")}</button></div>`:"";
const devoluciones=`<div class="plegables"><details><summary>${tr("Devoluciones")}</summary><p>${tr("Tienes 30 días desde que recibes la obra para pedir una devolución; el envío de regreso corre por tu cuenta. Si llega dañada, avisa dentro de las 48 horas.")}</p><p><a href="devoluciones.html" target="_blank" rel="noopener">${tr("Condiciones completas")}</a></p></details></div>`;

C.vista=async function(main,aviso){
  const yo=++turno;
  const cab=`<div class="cabeza"><h1>${tr("Tu carrito")}</h1></div>`;
  if(!main.querySelector(".carro"))main.innerHTML=cab+`<p class="vacio" role="status">${tr("Cargando…")}</p>`;
  const c=await cargaCarrito(main,yo,cab);if(!c)return;
  aviso=aviso||c.aviso;
  const nota=aviso?`<p class="pendiente" role="alert">${esc(aviso)}</p>`:"";
  if(c.vacio)main.innerHTML=cab+nota+pendienteHtml()+vacio();
  else{
    const hayFalta=c.lineas.some(l=>l.libres<l.q);
    main.innerHTML=cab+nota+pendienteHtml()+`<div class="carro">
     <ul class="lineas">${c.lineas.map(linea).join("")}</ul>
     <div class="resumen">
      <dl class="totales"><div class="total"><dt>${tr("Subtotal")}</dt><dd>${mxn(c.subtotal)}</dd></div></dl>
      <p class="mono mut">${tr("La entrega se calcula con tu domicilio en el siguiente paso.")}</p>
      ${hayFalta?`<p class="aviso" role="status">${tr("Quita las piezas que ya no están para continuar.")}</p><button type="button" class="comprar" disabled>${tr("Continuar compra")}</button>`:`<a class="comprar" href="#/comprar">${tr("Continuar compra")}</a>`}
      ${devoluciones}
     </div></div>`;
  }
  enlaza(main);
};
function enlaza(main){
  main.querySelectorAll("[data-quitar]").forEach(b=>b.onclick=async()=>{items=items.filter(i=>clave(i)!==b.dataset.quitar);guarda();await C.vista(main);(main.querySelector("[data-quitar]")||main).focus({preventScroll:true});anuncia(tr("Pieza quitada del carrito"))});
  main.querySelectorAll("[data-q]").forEach(s=>s.onchange=async()=>{const h=s.dataset.q;items.find(i=>clave(i)===h).q=+s.value;guarda();await C.vista(main);main.querySelector(`[data-q="${h}"]`)?.focus({preventScroll:true})});
  main.querySelectorAll("[data-marco]").forEach(c=>c.onchange=()=>{const i=enCarrito(c.dataset.marco);if(i){i.marco=c.checked;guarda()}});
  const lib=main.querySelector("#bLiberar");if(lib)lib.onclick=async()=>{lib.disabled=true;await libera();await C.vista(main)};
}
async function libera(){
  if(!pend)return;
  try{
    const r=await api("/cancelar",{pedido:pend.pedido,token:pend.token});
    if(r.estado==="pagado")items=[];
    pend=null;pon("cucoarts-pago",null);guarda();await refresca();
  }catch(e){if(e.message==="pedido"){pend=null;pon("cucoarts-pago",null)}}
}

/* ---------- compra en tres pasos: tus datos, entrega, pago ---------- */
/* los datos personales se quedan solo en esta pestaña (sessionStorage) */
const leeS=()=>{try{return JSON.parse(sessionStorage.getItem("cucoarts-compra"))||{}}catch(e){return{}}};
let compra=leeS();
const guardaS=()=>{try{sessionStorage.setItem("cucoarts-compra",JSON.stringify(compra))}catch(e){}};
const sesion=()=>lee("cucoarts-sesion",null);
let cuenta=null;
async function traeCuenta(){
  cuenta=null;if(!sesion())return;
  try{cuenta=await api("/cuenta",{sesion:sesion()})}catch(e){if(e.message==="sesion")pon("cucoarts-sesion",null)}
}
/* despierta las dos funciones de dirección antes de que el comprador escriba: texto e id vacíos se rechazan en el
   servidor antes de consultar Amazon Location o gastar el tope diario */
let calentado=0,vuelo=Promise.resolve();
function calienta(){
  if(!estado?.direcciones||Date.now()-calentado<240000)return;
  calentado=Date.now();
  api("/direcciones",{q:""}).catch(()=>{});api("/direcciones/elegir",{id:""}).catch(()=>{});
}
const nombrePais=p=>{try{return new Intl.DisplayNames([I18N.lang],{type:"region"}).of(p)}catch(e){return p}};
const CAMPOS={correo:"Revisa tu correo.",nombre:"Escribe tu nombre.",telefono:"El teléfono necesita al menos 10 dígitos.",codigo_postal:"Revisa el código postal (en México son 5 dígitos).",direccion:"Completa calle, número y ciudad.",colonia:"Escribe tu colonia.",pais:"Todavía no enviamos a ese país.",sin_transferencia:"Por ahora no recibimos transferencias. Paga con tarjeta.",transferencias_abiertas:"Ya tienes dos apartados sin pagar con ese correo. Paga uno o espera a que se libere.",envio:"Esa entrega ya no aplica a tu domicilio. Elige otra.",limite:"Hubo demasiados intentos seguidos. Espera un rato y vuelve a probar."};
const avisoPrivacidad=`<p class="mono mut centro">${tr("Usamos tus datos para tu pedido y tu cuenta.")} <a href="privacidad.html" target="_blank" rel="noopener">${tr("Aviso de privacidad")}</a></p>`;
const campo=(id,etiqueta,valor,extra="")=>`<label class="campo">${etiqueta}<input name="${id}" value="${esc(valor)}" ${extra}></label>`;
const contactoOk=()=>!!compra.contacto;
const entregaOk=()=>!!compra.entregaLista;
const destino=()=>compra.recoger?{recoger:true}:compra.direccion?{country:compra.direccion.country,postal_code:compra.direccion.postal_code}:null;
const dirTexto=d=>[d.line1,d.interior&&"Int. "+d.interior,d.colonia,d.line2,d.postal_code,d.city,d.state,nombrePais(d.country)].filter(Boolean).join(", ");

const o1=c=>{const o=obras.get(c.lineas[0].h);return o&&o.imgs[0]?`<img src="${esc(Foto.url(o.imgs[0].u,160))}" alt="">`:""};
C.comprar=async function(main,foco){
  const yo=++turno;
  const cab=`<div class="cabeza"><h1>${tr("Finalizar compra")}</h1></div>`;
  if(!main.querySelector(".pasos"))main.innerHTML=cab+`<p class="vacio" role="status">${tr("Cargando…")}</p>`;
  if(sesion()&&!cuenta){
    await traeCuenta();if(yo!==turno)return;
    if(cuenta&&!compra.contacto){const p=cuenta.perfil||{};compra.previo={correo:cuenta.correo,nombre:p.nombre,telefono:p.telefono};compra.direccion=compra.direccion||p.direccion||undefined}
  }
  const c=await cargaCarrito(main,yo,cab,destino());if(!c)return;
  if(c.vacio){main.innerHTML=cab+vacio();return}
  calienta();
  if(c.lineas.some(l=>l.libres<l.q)){location.hash="#/carrito";return}
  if(entregaOk()&&!c.opciones.length){compra.entregaLista=false;guardaS()}
  const actual=!contactoOk()?1:!entregaOk()?2:3;
  const q=compra.contacto||compra.previo||(cuenta?{correo:cuenta.correo}:{}), d=compra.direccion||{}, pais=d.country||"MX";
  const cab_=(n,t,hecho)=>`<div class="paso-cab"><h2 tabindex="-1" id="p${n}">${n}. ${t}</h2>${hecho?`<button type="button" class="liga" data-editar="${n}">${tr("Editar")}</button>`:""}</div>`;

  const paso1=actual===1?`${cab_(1,tr("Tus datos"))}
    <p class="mono mut">${cuenta?tr("Entraste como {c}. Puedes usar otro correo para este pedido.",{c:esc(cuenta.correo)}):`${tr("¿Ya tienes cuenta?")} <a href="#/cuenta">${tr("Entrar")}</a>. ${tr("También puedes comprar sin ella.")}`}</p>
    <form id="f1" class="forma">
     ${campo("correo",tr("Correo"),q.correo||"",'type="email" autocomplete="email" required maxlength="120"')}
     ${campo("nombre",tr("Nombre y apellido"),q.nombre||"",'autocomplete="name" required minlength="2" maxlength="80"')}
     ${campo("telefono",tr("Teléfono (WhatsApp)"),q.telefono||"",'type="tel" autocomplete="tel" required minlength="10" maxlength="25"')}
     <button class="comprar">${tr("Continuar a la entrega")}</button></form>${avisoPrivacidad}`
   :`${cab_(1,tr("Tus datos"),true)}<p>${esc(compra.contacto.nombre)}<br><span class="mut">${esc(compra.contacto.correo)} · ${esc(telBonito(compra.contacto.telefono))}</span></p>`;

  let paso2=cab_(2,tr("Entrega"),actual===3);
  if(actual===2){
    const sel=c.opciones.includes(c.envio.metodo)?c.envio.metodo:null;
    paso2+=`<fieldset class="modo"><legend class="sr">${tr("¿Cómo la quieres recibir?")}</legend>
      <label class="opcion"><input type="radio" name="modo" value="envio"${compra.recoger?"":" checked"}><span>${tr("Enviármela a un domicilio")}</span></label>
      <label class="opcion"><input type="radio" name="modo" value="recoger"${compra.recoger?" checked":""}><span>${tr("La recojo en Monterrey")}</span></label></fieldset>
     ${compra.recoger||sel||!estado.direcciones?"":`<div class="forma buscador">
      <div class="combo"><label class="campo">${tr("Calle y número")}<input id="buscaDir" type="text" autocomplete="off" maxlength="100" placeholder="${tr("Ej. Padre Mier 1000, Monterrey")}" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="sugerencias"></label>
      <ul id="sugerencias" class="sugerencias" role="listbox" hidden></ul></div>
      <p class="mono mut" id="avisoDir" role="status">${tr("Elige una sugerencia y confirma tus datos. La búsqueda usa Amazon Location.")}</p></div>
      <p class="mono mut o-cp">${tr("o empieza por tu código postal")}</p>`}
     ${compra.recoger?"":`<form id="f2" class="forma corta">
      <label class="campo">${tr("País")}<select name="country" autocomplete="country">${estado.paises.map(p=>`<option value="${p}"${p===pais?" selected":""}>${esc(nombrePais(p))}</option>`).join("")}</select></label>
      ${campo("postal_code",tr("Código postal"),d.postal_code||"",'autocomplete="postal-code" inputmode="numeric" required minlength="3" maxlength="12"')}
      <button class="${sel?"pill ancho":"comprar"}">${tr(sel?"Cambiar código postal":"Ver entregas y precios")}</button></form>`}
     ${sel?`<div id="resto"><fieldset class="metodos"><legend>${tr("Entrega")}</legend>${estado.envios.filter(e=>c.opciones.includes(e.id)).map(e=>`<label class="opcion"><input type="radio" name="envio" value="${esc(e.id)}"${e.id===sel?" checked":""}><span>${esc(envioDe(e.id).nombre)}<small class="mono mut">${esc(notaDe(c,e.id))}</small></span><b class="mono">${e.monto?mxn(e.monto):tr("Gratis")}</b></label>`).join("")}</fieldset>
      <form id="f3" class="forma">${compra.recoger?"":`
       <div class="combo">${campo("line1",tr("Calle y número"),d.line1||"",`autocomplete="${estado.direcciones&&pais==="MX"?"off":"address-line1"}" required minlength="3" maxlength="120"${estado.direcciones&&pais==="MX"?' role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="sugerencias3"':""}`)}
       ${estado.direcciones&&pais==="MX"?'<ul id="sugerencias3" class="sugerencias" role="listbox" hidden></ul>':""}</div>
       ${estado.direcciones&&pais==="MX"?'<p class="mono mut" id="avisoDir3" role="status">${tr("Al escribir calle y número te sugerimos el resto.")}</p>':""}
       ${campo("interior",tr("Número interior o depto. (opcional)"),d.interior||"",'autocomplete="off" maxlength="20"')}
       ${campo("colonia",tr("Colonia"),d.colonia||"",`autocomplete="address-level3" maxlength="80"${pais==="MX"?' required minlength="2"':""}`)}
       ${campo("line2",tr("Referencias (opcional)"),d.line2||"",'autocomplete="address-line2" maxlength="120"')}
       ${campo("city",tr("Ciudad o municipio"),d.city||"",'autocomplete="address-level2" required minlength="2" maxlength="60"')}
       ${campo("state",tr("Estado"),d.state||"",'autocomplete="address-level1" maxlength="60"')}`}
       ${cuenta&&compra.contacto.correo.toLowerCase()===cuenta.correo?`<label class="enmarcar"><input type="checkbox" id="recordar" checked><span>${tr("Guardar estos datos en mi cuenta")}</span></label>`:""}
       <button class="comprar">${tr("Continuar al pago")}</button></form></div>`:""}`;
  }else if(actual===3)paso2+=`<p>${esc(envioDe(c.envio.metodo,c.envio.nombre).nombre)} · <b>${c.envio.monto?mxn(c.envio.monto):tr("Gratis")}</b>${compra.recoger?"":`<br><span class="mut">${esc(dirTexto(compra.direccion))}</span>`}</p>`;

  const transf=!!estado.transferencia&&compra.pago==="transferencia";
  const paso3=cab_(3,tr("Pago"))+(actual===3?`${estado.transferencia?`<fieldset class="metodos"><legend>${tr("¿Cómo quieres pagar?")}</legend>
      <label class="opcion"><input type="radio" name="pago" value="tarjeta"${transf?"":" checked"}><span>${tr("Tarjeta")}<small class="mono mut">${tr("En la página segura del cobrador")}</small></span></label>
      <label class="opcion"><input type="radio" name="pago" value="transferencia"${transf?" checked":""}><span>${tr("Transferencia bancaria")}<small class="mono mut">${tr("Te mandamos los datos a tu correo")}</small></span></label></fieldset>`:""}
    ${transf&&!real()?`<p class="pendiente" role="note"><b>${tr("Tienda en prueba: todavía no transfieras dinero.")}</b></p>`:""}
    <p>${tr(transf?"Apartamos tu obra y queda pendiente hasta que confirmemos tu pago. Tienes 48 horas para transferir y responder el correo con tu comprobante.":"Pagas con tarjeta en la página segura del cobrador. No guardamos datos de tu tarjeta.")}</p>
    <button type="button" class="comprar" id="bPagar">${transf?tr("Apartar y recibir los datos"):tr("Pagar {m}",{m:mxn(c.total)})}</button>
    <p class="mono mut centro" id="estadoPago" role="status">${transf?tr("Total a transferir: {m}",{m:mxn(c.total)}):tr("Al continuar se apartan tus piezas por {n} minutos.",{n:estado.reservaMin})}</p>
    ${real()?"":`<p class="mono mut centro">${esc(avisoModo())}</p>`}${real()||transf||estado.modo==="simulado"?"":`<p class="mono centro">${tr("Tarjeta de prueba:")} <b>4242 4242 4242 4242</b><br>${tr("Vence 12/30 · CVC 123 · cualquier nombre")}</p>`}`:"");

  const conEntrega=actual>1&&!!c.envio.metodo, intl=conEntrega&&c.envio.metodo==="internacional";
  const total=mxn(conEntrega?c.total:c.subtotal), etiqueta=tr(conEntrega&&!intl?"Total":intl?"Total hoy":"Subtotal");
  const pedido=`<ul class="recibo">${c.lineas.map(l=>{const o=obras.get(l.h);return `<li>${o&&o.imgs[0]?`<img src="${esc(Foto.url(o.imgs[0].u,160))}" alt="">`:""}<span><b>${esc(l.titulo)}</b>, ${tr("de ")}${esc(dato(l.artistaNombre))}${l.talla?" · "+tr("Talla {t}",{t:esc(l.talla)}):""}${l.q>1?" x"+l.q:""}${l.enmarcar?`<small class="mono mut">${tr("Enmarcado por cotizar")}</small>`:""}${sobre(l)}</span><span class="mono">${mxn(l.precio*l.q)}</span></li>`}).join("")}</ul>
    <dl class="totales"><div><dt>${tr("Obra")}</dt><dd>${mxn(c.subtotal)}</dd></div><div><dt>${tr(intl?"Envío base":"Entrega")}</dt><dd>${conEntrega?(c.envio.monto?mxn(c.envio.monto):tr("Gratis")):tr("Por calcular")}</dd></div><div class="total"><dt>${etiqueta}</dt><dd>${total}</dd></div></dl>
    ${intl?`<p class="mono mut">${tr("El envío internacional se confirma por correo según tu dirección.")}</p>`:""}`;
  const nPiezas=c.lineas.reduce((s,l)=>s+l.q,0);

  main.innerHTML=cab+pendienteHtml()+`<details class="ver-pedido"><summary>${o1(c)}<span>${tr("Tu pedido ({n})",{n:nPiezas})}</span><b class="mono">${total}</b></summary>${pedido}<p><a href="#/carrito">${tr("Editar carrito")}</a></p></details>
   <div class="carro">
   <ol class="pasos">${[paso1,paso2,paso3].map((h,i)=>`<li class="${i+1===actual?"abierto":i+1<actual?"listo":"cerrado"}"${i+1===actual?' aria-current="step"':""}>${h}</li>`).join("")}</ol>
   <aside class="resumen"><div class="paso-cab"><h2>${tr("Tu pedido")}</h2><a class="liga" href="#/carrito">${tr("Editar")}</a></div>
    ${pedido}
    ${devoluciones}</aside></div>`;
  enlazaCompra(main);
  if(foco)main.querySelector("#p"+foco)?.focus();
};
function enlazaCompra(main){
  const otra=f=>C.comprar(main,f);
  const datosDe=f=>Object.fromEntries(new FormData(f));
  const lib=main.querySelector("#bLiberar");if(lib)lib.onclick=async()=>{lib.disabled=true;await libera();await otra()};
  const f1=main.querySelector("#f1");if(f1)f1.onsubmit=e=>{e.preventDefault();compra.contacto=datosDe(f1);guardaS();otra(2)};
  main.querySelectorAll("[data-editar]").forEach(b=>b.onclick=()=>{const n=+b.dataset.editar;compra.entregaLista=false;if(n===1){compra.previo=compra.contacto;delete compra.contacto}guardaS();otra(n)});
  main.querySelectorAll("[name=modo]").forEach(r=>r.onchange=async()=>{compra.recoger=r.value==="recoger";guardaS();await otra();main.querySelector(`[name=modo][value=${r.value}]`)?.focus()});
  const tel=main.querySelector("[name=telefono]");
  if(tel){const pon_=()=>{tel.value=telBonito(tel.value)};tel.onblur=pon_;tel.form.addEventListener("submit",pon_,true);pon_()}
  const f2=main.querySelector("#f2"), f3=main.querySelector("#f3");
  const sugiere=(busca,lista,aviso)=>{
    if(!busca||!lista)return;
    let espera,pedido=0,sel=-1;
    const opc=()=>[...lista.querySelectorAll("button")];
    const abre=v=>{lista.hidden=!v;busca.setAttribute("aria-expanded",v);if(!v){sel=-1;busca.removeAttribute("aria-activedescendant")}};
    const fila=t=>{lista.innerHTML=`<li class="nota mono mut">${t}</li>`;abre(true)};
    const marca=n=>{const o=opc();if(!o.length)return;sel=(n+o.length)%o.length;o.forEach((b,k)=>b.setAttribute("aria-selected",k===sel));busca.setAttribute("aria-activedescendant",o[sel].id);o[sel].scrollIntoView({block:"nearest"})};
    busca.addEventListener("keydown",e=>{
      if(lista.hidden)return;
      if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();marca(sel+(e.key==="ArrowDown"?1:sel<0?0:-1))}
      else if(e.key==="Enter"&&sel>=0){e.preventDefault();opc()[sel].click()}
      else if(e.key==="Escape"){e.preventDefault();abre(false)}
    });
    busca.addEventListener("blur",()=>setTimeout(()=>{if(!lista.contains(document.activeElement))abre(false)},200));
    busca.addEventListener("input",()=>{
      clearTimeout(espera);const q=busca.value.trim(),mio=++pedido;sel=-1;
      if(q.length<6||!/\d/.test(q)){lista.innerHTML="";abre(false);return}     /* se busca cuando ya hay calle y número */
      fila(tr("Buscando…"));
      espera=setTimeout(async()=>{
        try{
          /* una búsqueda a la vez: las funciones atienden pocas en paralelo y las de texto ya viejo no se mandan */
          const turnoDir=vuelo.then(()=>mio===pedido&&busca.isConnected?api("/direcciones",{q}):null);vuelo=turnoDir.catch(()=>{});
          const r=await turnoDir;if(!r||mio!==pedido||!busca.isConnected)return;
          const {sugerencias}=r;
          aviso.textContent=tr(sugerencias.length?"Elige la tuya en la lista. Si no está, captúrala a mano.":"No la encontramos. Captúrala a mano.");
          if(!sugerencias.length){fila(tr("Sin resultados: captúrala a mano"));return}
          lista.innerHTML="";abre(true);
          sugerencias.forEach((s,k)=>{const li=document.createElement("li"),b=document.createElement("button");b.type="button";b.id=lista.id+"-"+k;b.setAttribute("role","option");li.setAttribute("role","presentation");
            b.innerHTML=`<b>${esc(s.line1)}</b><small class="mono mut">${esc([s.colonia,s.postal_code+" "+s.city,s.state].filter(Boolean).join(", "))}</small>`;
            b.onmousedown=e=>e.preventDefault();          /* que no se cierre antes del clic */
            b.onclick=async()=>{
              opc().forEach(x=>x.disabled=true);busca.value=s.line1;fila(tr("Calculando tu entrega…"));let d;
              try{({direccion:d}=await api("/direcciones/elegir",{id:s.id,q}))}
              catch(e){abre(false);aviso.textContent=tr("No pudimos tomar esa dirección. Captúrala a mano.");return}
              compra.direccion={...compra.direccion,...d,interior:"",line2:"",country:"MX"};guardaS();await otra();
              const f=main.querySelector("#f3");(f?.querySelector("[name=interior]")||f?.querySelector("button.comprar"))?.focus({preventScroll:true});
              main.querySelector("#resto")?.scrollIntoView({block:"start"})};
            li.appendChild(b);lista.appendChild(li)});
        }catch(e){if(mio===pedido){abre(false);aviso.textContent=tr(e.message==="limite"?"La búsqueda llegó a su tope por ahora. Captúrala a mano.":"No pudimos buscar. Captúrala a mano.")}}
      },450);
    });
  };
  sugiere(main.querySelector("#buscaDir"),main.querySelector("#sugerencias"),main.querySelector("#avisoDir"));
  sugiere(main.querySelector("#f3 [name=line1]"),main.querySelector("#sugerencias3"),main.querySelector("#avisoDir3"));
  const junta=()=>{compra.direccion={...compra.direccion,...(f2?datosDe(f2):{}),...(f3&&!compra.recoger?datosDe(f3):{})};if(compra.direccion.postal_code)compra.direccion.postal_code=compra.direccion.postal_code.trim()};
  if(f2){
    /* si cambia el país o el código postal, los precios de abajo dejan de valer */
    f2.querySelectorAll("[name=country],[name=postal_code]").forEach(i=>i.oninput=()=>main.querySelector("#resto")?.remove());
    f2.onsubmit=async e=>{e.preventDefault();junta();guardaS();await otra();(main.querySelector("#f3 input")||main.querySelector("#p2"))?.focus()};
  }
  main.querySelectorAll("[name=envio]").forEach(r=>r.onchange=async()=>{envio=r.value;pon("cucoarts-envio",envio);if(!compra.recoger)junta();guardaS();await otra();main.querySelector(`[name=envio][value="${envio}"]`)?.focus({preventScroll:true})});
  if(f3)f3.onsubmit=async e=>{
    e.preventDefault();if(!compra.recoger)junta();
    compra.entregaLista=true;guardaS();
    if(main.querySelector("#recordar")?.checked){await api("/cuenta/guardar",{sesion:sesion(),contacto:compra.contacto,direccion:compra.recoger?null:compra.direccion}).catch(()=>{});cuenta=null}
    otra(3);
  };
  main.querySelectorAll("[name=pago]").forEach(r=>r.onchange=async()=>{compra.pago=r.value;guardaS();await otra();main.querySelector(`[name=pago][value=${r.value}]`)?.focus({preventScroll:true})});
  const pagar=main.querySelector("#bPagar");
  if(pagar)pagar.onclick=async()=>{
    pagar.disabled=true;const transf=!!estado.transferencia&&compra.pago==="transferencia";
    main.querySelector("#estadoPago").textContent=tr(transf?"Apartando tu obra…":"Abriendo la página de pago…");
    try{
      const r=await api("/checkout",{lang:I18N.lang,items,envio,ref:lee("cucoarts-ref",null),contacto:compra.contacto,direccion:compra.recoger?null:compra.direccion,anterior:pend&&{pedido:pend.pedido,token:pend.token},pago:transf?"transferencia":"tarjeta"});
      if(r.transferencia){
        items=[];pend=null;pon("cucoarts-pago",null);guarda();
        compra.entregaLista=false;guardaS();await refresca().catch(()=>{});location.hash="#/pedido/"+r.seguimiento;return;
      }
      pend={pedido:r.pedido,token:r.token,expira:r.expira,items:items.map(i=>i.h)};pon("cucoarts-pago",pend);
      location.assign(r.url);
    }catch(e){
      if(CAMPOS[e.message]){compra.entregaLista=false;if(["correo","nombre","telefono"].includes(e.message)){compra.previo=compra.contacto;delete compra.contacto}guardaS()}
      await refresca().catch(()=>{});await otra();
      const n=document.createElement("p");n.className="pendiente error";n.setAttribute("role","alert");n.textContent=CAMPOS[e.message]?tr(CAMPOS[e.message]):texto(e);main.querySelector(".cabeza").after(n);n.scrollIntoView({block:"nearest"});
    }
  };
}

/* ---------- mi cuenta: se entra con un enlace al correo, sin contraseña ---------- */
const ESTADOS={pagado:"Pago recibido",preparando:"Preparando",empacada:"Empacada",enviado:"Enviada",en_camino:"En camino",listo_recoger:"Lista para recoger",entregado:"Entregada",cancelado:"Cancelado",reembolsado:"Reembolsado",revisar:"En revisión"};
C.cuenta=async function(main){
  const yo=++turno, cab=t=>`<div class="cabeza"><h1>${t}</h1></div>`;
  main.innerHTML=cab(tr("Mi cuenta"))+`<p class="vacio" role="status">${tr("Cargando…")}</p>`;
  await traeCuenta();if(yo!==turno)return;
  if(!cuenta){
    main.innerHTML=cab(tr("Mi cuenta"))+`<div class="gracias"><p class="centro">${tr("Te mandamos un enlace a tu correo. Sin contraseñas.")}</p>
     <form id="fc" class="forma">${campo("correo",tr("Correo"),"",'type="email" autocomplete="email" required maxlength="120"')}<button class="comprar">${tr("Enviarme el enlace")}</button></form>${avisoPrivacidad}
     <p class="centro" id="estadoCuenta" role="status"></p></div>`;
    main.querySelector("#fc").onsubmit=async e=>{
      e.preventDefault();const est=main.querySelector("#estadoCuenta"),b=e.target.querySelector("button");b.disabled=true;
      try{const r=await api("/cuenta/enlace",{correo:e.target.correo.value,lang:I18N.lang});est.innerHTML=tr("Listo: revisa tu correo. El enlace sirve por 15 minutos.")+(r.enlaceLocal?`<br><br><b>${tr("Prueba local:")}</b> ${tr("no se envían correos.")} <a href="${esc(r.enlaceLocal)}">${tr("Abrir el enlace")}</a>`:"")}
      catch(x){est.textContent=tr(CAMPOS[x.message]||"No pudimos enviar el enlace. Inténtalo de nuevo.");b.disabled=false}
    };
    return;
  }
  const p=cuenta.perfil;
  main.innerHTML=cab(tr("Mi cuenta"))+`<div class="gracias"><p class="centro">${esc(cuenta.correo)}</p>
   <h2>${tr("Mis obras")}</h2>${cuenta.pedidos.length?`<ul class="recibo">${cuenta.pedidos.map(x=>`<li><span><b>${esc(x.obras.join(", "))}</b><small class="mono mut">${esc(x.id)} · ${tr(ESTADOS[x.estado]||x.estado)} · ${mxn(x.total)}</small></span><a class="pill" href="#/pedido/${esc(x.seguimiento)}">${tr("Seguir")}</a></li>`).join("")}</ul>`:`<p class="mut">${tr("Aquí aparecerán tus compras.")}</p>`}
   <h2 class="sep">${tr("Mis datos")}</h2>${p?`<p>${esc(p.nombre)}<br>${esc(telBonito(p.telefono||""))}${p.direccion?"<br>"+esc(dirTexto(p.direccion)):""}</p>`:`<p class="mut">${tr("Se guardan cuando haces tu primera compra, si así lo eliges.")}</p>`}
   <div class="mas"><a class="pill" href="#/">${tr("Ver las obras")}</a> <button type="button" class="pill" id="bSalir">${tr("Salir")}</button></div>
   <p class="centro"><button type="button" class="liga" id="bBorrar" aria-expanded="false" aria-controls="confirmaBorrar">${tr("Borrar mi cuenta")}</button></p>
   <div id="confirmaBorrar" class="pendiente" hidden><p><b>${tr("¿Borrar tu cuenta?")}</b> ${tr("Se borran tus datos guardados, tus sesiones y la lista de tus obras. Los pedidos pagados se conservan para la entrega, devoluciones y obligaciones fiscales; su enlace de seguimiento sigue sirviendo. No se puede deshacer.")}</p>
    <button type="button" class="pill" id="bSiBorrar">${tr("Sí, borrar mi cuenta")}</button> <button type="button" class="pill" id="bNoBorrar">${tr("No, conservarla")}</button><p id="estadoBorrar" role="status"></p></div></div>`;
  const borra=main.querySelector("#bBorrar"),caja=main.querySelector("#confirmaBorrar");
  const abre=v=>{caja.hidden=!v;borra.setAttribute("aria-expanded",v);(v?main.querySelector("#bNoBorrar"):borra).focus()};
  borra.onclick=()=>abre(caja.hidden);
  main.querySelector("#bNoBorrar").onclick=()=>abre(false);
  main.querySelector("#bSiBorrar").onclick=async e=>{
    e.target.disabled=true;
    try{await api("/cuenta/borrar",{sesion:sesion(),confirmar:true})}
    catch(x){if(x.message!=="sesion"){e.target.disabled=false;main.querySelector("#estadoBorrar").textContent=tr("No se pudo borrar. Inténtalo de nuevo.");return}}
    pon("cucoarts-sesion",null);cuenta=null;compra={};guardaS();
    main.innerHTML=cab(tr("Cuenta borrada"))+`<div class="gracias"><p class="centro" role="status">${tr("Listo. Tus datos guardados ya no están.")}</p><div class="mas"><a class="pill" href="#/">${tr("Ver las obras")}</a></div></div>`;
  };
  main.querySelector("#bSalir").onclick=async()=>{await api("/cuenta/salir",{sesion:sesion()}).catch(()=>{});pon("cucoarts-sesion",null);cuenta=null;compra={};guardaS();C.cuenta(main)};
};
C.entrar=async function(main,token){
  const yo=++turno;history.replaceState(null,"",location.pathname+"#/entrar");   /* el enlace no se queda en el historial */
  const falla=()=>{main.innerHTML=`<div class="cabeza"><h1>${tr("El enlace ya no sirve")}</h1><p>${tr("Vence a los 15 minutos y solo se usa una vez.")}</p><p><a class="pill" href="#/cuenta">${tr("Pedir otro")}</a></p></div>`};
  main.innerHTML=`<p class="vacio" role="status">${tr("Un momento…")}</p>`;
  try{
    const m=await api("/cuenta/entrar",{token});if(yo!==turno)return;
    main.innerHTML=`<div class="cabeza"><h1>${tr("Entrar a tu cuenta")}</h1><p>${esc(m.correo)}</p></div><div class="gracias"><button type="button" class="comprar" id="bEntrar">${tr("Entrar")}</button><p class="centro mut">${tr("¿No es tu correo? Cierra esta página.")}</p></div>`;
    main.querySelector("#bEntrar").onclick=async e=>{
      e.target.disabled=true;
      try{
        const r=await api("/cuenta/entrar",{token,confirmar:true});
        pon("cucoarts-sesion",r.sesion);cuenta=null;
        if((compra.contacto||compra.previo||{}).correo!==r.correo)compra={recoger:compra.recoger};else compra.entregaLista=false;
        guardaS();location.replace(location.pathname+(items.length?"#/comprar":"#/cuenta"));
      }catch(x){falla()}
    };
  }catch(e){if(yo===turno)falla()}
};

/* ---------- regreso del cobrador ---------- */
function medirCompra(r){
  try{
    sessionStorage.setItem("cucoarts-medir",JSON.stringify({transaction_id:r.pedido,value:r.total,shipping:r.envio.monto,currency:"MXN",
      items:r.items.map(x=>({item_id:x.h,...(x.talla?{item_variant:x.talla}:{}),item_name:x.titulo,item_brand:x.artistaNombre,price:x.precio,quantity:x.q}))}));
  }catch(e){return}
  const f=document.createElement("iframe");f.src="/tienda/medicion.html";f.hidden=true;f.referrerPolicy="no-referrer";f.title="Medición";document.body.append(f);
}
C.gracias=async function(main){
  const yo=++turno,id=new URLSearchParams(location.search).get("session_id");
  const pinta=(t,cuerpo)=>{main.innerHTML=`<div class="cabeza"><h1>${t}</h1></div><div class="gracias">${cuerpo}</div><div class="mas"><a class="pill" href="#/">${tr("Seguir viendo obra")}</a></div>`};
  if(!id){pinta(tr("No hay un pago que mostrar"),"");return}
  pinta(tr("Confirmando tu pago…"),`<p class="mono mut centro" role="status">${tr("Un momento")}</p>`);
  let r=null;
  for(let i=0;i<4&&yo===turno;i++){
    try{r=await api("/sesion?session_id="+encodeURIComponent(id))}catch(e){r=null}
    if(r&&r.estado!=="pendiente_pago")break;
    await new Promise(ok=>setTimeout(ok,1500));
  }
  if(yo!==turno)return;
  if(r&&r.estado==="pagado"&&real())medirCompra(r);
  if(!r||r.estado==="pendiente_pago")return pinta(tr("Aún no se confirma"),`<p class="centro">${tr("Si el cargo se hizo, te avisamos por correo. No vuelvas a pagar.")}</p>`);
  if(r.estado==="expirado"||r.estado==="cancelado")return pinta(tr("El pago no se completó"),`<p class="centro">${tr("No se hizo ningún cargo. Tu carrito sigue aquí.")}</p><div class="mas"><a class="pill" href="#/carrito">${tr("Volver al carrito")}</a></div>`);
  if(pend&&pend.pedido===r.pedido){
    r.items.forEach(x=>{const it=enCarrito(x.h,x.talla);if(it){it.q-=x.q}});
    items=items.filter(i=>i.q>0);pend=null;pon("cucoarts-pago",null);guarda();
    await refresca().catch(()=>{});
  }
  pinta(tr(r.estado==="revisar"?"Recibimos tu pago":"Gracias, ya es tuya"),`<p class="mono centro">${tr("Pedido {id}",{id:esc(r.pedido)})}</p>
   <ul class="recibo">${r.items.map(x=>`<li><span><b>${esc(x.titulo)}</b>, ${tr("de ")}${esc(dato(x.artistaNombre))}${x.talla?" · "+tr("Talla {t}",{t:esc(x.talla)}):""}${x.q>1?" x"+x.q:""}${x.enmarcar?" · "+tr("enmarcado por cotizar"):""}${sobre(x)}</span><span class="mono">${mxn(x.precio*x.q)}</span></li>`).join("")}
   <li><span>${esc(envioDe(r.envio.metodo,r.envio.nombre).nombre)}</span><span class="mono">${r.envio.monto?mxn(r.envio.monto):tr("Gratis")}</span></li><li class="total"><span>${tr("Total")}</span><span class="mono">${mxn(r.total)}</span></li></ul>
   <p class="centro"><a href="#/cuenta">${tr("Entra a tu cuenta")}</a> ${tr("con el correo de tu compra para verla cuando quieras.")}</p>
   <p class="centro">${tr(r.estado==="revisar"?"Estamos revisando tu pedido y te escribimos por correo.":"Te escribimos por correo para coordinar la entrega.")}</p>
   ${r.seguimiento?`<div class="mas seguir"><a class="comprar" href="#/pedido/${esc(r.seguimiento)}">${tr("Seguir tu obra")}</a></div><p class="mono mut centro">${tr("Es un enlace privado: también va en tu correo.")}</p>`:""}`);
};

/* al cambiar de vista: procesa el regreso cancelado, limpia la dirección y guarda la referencia (?ref=) */
C.alCambiar=async function(vista){
  const q=new URLSearchParams(location.search);
  if(q.get("ref"))pon("cucoarts-ref",q.get("ref").slice(0,40));
  const limpia=()=>history.replaceState(null,"",location.pathname+location.hash);
  if(q.has("cancelado")){limpia();await libera();return true}
  if(q.has("session_id")&&vista!=="gracias")limpia();
  return false;
};
C.cancela=()=>{turno++};
/* si se vuelve con «atrás» desde el cobrador, el navegador puede mostrar la página guardada */
addEventListener("pageshow",e=>{if(e.persisted&&C.activo)location.reload()});
return C;
})();

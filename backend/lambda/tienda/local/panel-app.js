(function(){
"use strict";
const vista=document.getElementById("vista"),msg=document.getElementById("msg");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mxn=n=>"$"+n.toLocaleString("es-MX")+" MXN";
const cuando=iso=>new Date(iso).toLocaleString("es-MX",{timeZone:"America/Monterrey",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
const NOMBRES={pendiente_pago:"Sin pagar",pendiente_transferencia:"Esperando transferencia",expirado:"Expirado",cancelado:"Cancelado",reembolsado:"Reembolsado",revisar:"REVISAR"};
let datos=null,pestana="atender";
const nombre=(e,hist)=>hist&&e==="pendiente_pago"?"Pedido hecho":datos.pasos[e]||NOMBRES[e]||e;
const ERRORES={cambio:"Ese cambio ya no aplica (¿se hizo en otra ventana?). Recargamos la lista.",enlace:"El enlace de rastreo debe empezar con https://",monto:"Monto fuera del rango de la tarifa.",no_disponible:"Esa pieza ya no está libre (vendida o alguien la está pagando en línea). No la cobres.",cantidad:"Cantidad inválida.",obra_desconocida:"Elige una obra de la lista."};

async function api(ruta,cuerpo){
  const r=await fetch("/api/panel/"+ruta,{method:cuerpo?"POST":"GET",headers:{"X-Panel":"1",...(cuerpo?{"Content-Type":"application/json"}:{})},body:cuerpo?JSON.stringify(cuerpo):undefined});
  const j=await r.json();if(!j.ok)throw new Error(j.error);return j;
}
const porAtender=p=>p.estado==="revisar"||p.estado==="pendiente_transferencia"||(!!p.siguiente&&p.cobrado)||(p.cobrado&&!["cancelado","reembolsado"].includes(p.estado)&&(p.envio.porConfirmar||p.envio.falta>0||(p.enmarcado&&p.enmarcado.estado!=="cobrado")))||(["cancelado","reembolsado"].includes(p.estado)&&p.cobrado&&!p.devuelta);
const boton=(acc,txt,extra="")=>`<button type="button" class="pill" data-acc="${acc}" ${extra}>${txt}</button>`;

function tarjeta(p){
  const c=p.cliente||{},d=c.direccion,e=p.envio,cerrado=["cancelado","reembolsado"].includes(p.estado),sala=p.canal==="en_persona";
  const g=p.guia||{};
  const campoGuia=`<div class="campos"><label>Paquetería<input type="text" name="paqueteria" value="${esc(g.paqueteria)}" maxlength="60"></label><label>Número de guía<input type="text" name="numero" value="${esc(g.numero)}" maxlength="60"></label><label>Enlace de rastreo<input type="url" name="url" value="${esc(g.url)}" placeholder="https://" maxlength="300"></label></div>`;
  const conGuia=p.siguiente==="enviado"||["enviado","en_camino"].includes(p.estado);
  const envio=sala||!p.cobrado||cerrado?"":e.porConfirmar?`<p class="debe">Falta capturar el costo final del envío (cobrado: ${mxn(e.monto)}${e.tope?", tope "+mxn(e.tope):""}).</p>`:e.falta>0?`<p class="debe">Falta cobrar ${mxn(e.falta)} de envío.</p>`:"";
  const m=cerrado?null:p.enmarcado;
  const marco=!m?"":`<p class="debe">${m.estado==="por_cotizar"?"Pidió enmarcado: falta cotizarlo.":m.estado==="cotizado"?"Enmarcado cotizado en "+mxn(m.precio)+": falta confirmación y cobro.":"Enmarcado cobrado: "+mxn(m.precio)}</p>
   <div class="campos"><label>Precio del enmarcado (MXN)<input type="number" name="marco" min="1" step="1" value="${m.precio??""}"></label></div><label class="casilla"><input type="checkbox" name="marcoCobrado" ${m.estado==="cobrado"?"checked":""}> Ya lo confirmó y pagó</label><div class="acc">${boton("marco","Guardar y avisar precio")}</div>`;
  return `<article class="pedido" data-id="${esc(p.id)}" data-de="${esc(p.estado)}">
   <div class="fila"><h2>${p.items.map(l=>esc(l.titulo)+(l.talla?" (talla "+esc(l.talla)+")":"")+(l.q>1?" x"+l.q:"")).join(", ")}</h2><span class="estado">${esc(nombre(p.estado))}</span></div>
   <div class="fila mono mut"><span>${esc(p.id)} · ${cuando(p.creado)}</span><b>${mxn(p.total)}</b></div>
   <p>${esc(e.nombre)}${p.exposicion?" · "+esc(p.exposicion):""}${p.ref?" · ref "+esc(p.ref):""}</p>
   ${p.motivo?`<p class="debe">${esc(p.motivo)}</p>`:""}${envio}${marco}
   <details><summary>Datos, reparto e historial</summary>
    ${sala?"<p>Venta en persona, sin datos de comprador.</p>":`<p><b>${esc(c.nombre||"Sin datos todavía")}</b><br>${esc(c.correo||"")}<br>${esc(c.telefono||"")}<br>${d?esc([d.line1,d.interior&&"Int. "+d.interior,d.colonia,d.line2,d.postal_code,d.city,d.state,d.country].filter(Boolean).join(", ")):""}</p>`}
    <p class="mono">${p.items.flatMap(l=>l.reparto.map(r=>esc(r.beneficiario)+": "+mxn(Math.round(l.precio*l.q*r.porcentaje)/100))).join("<br>")}</p>
    <p class="mono mut">${p.historial.map(h=>esc(nombre(h.estado,true))+" · "+cuando(h.fecha)).join("<br>")}</p>
    ${e.porConfirmar||e.final!==null?`<div class="campos"><label>Costo final del envío (MXN)<input type="number" name="monto" min="${e.monto}" ${e.tope?`max="${e.tope}"`:""} step="1" value="${e.final??""}"></label></div><label class="casilla"><input type="checkbox" name="cobrado" ${e.extraCobrado?"checked":""}> La diferencia ya se cobró</label><div class="acc">${boton("envio","Guardar envío")}</div>`:""}
    <div class="acc">${p.anterior?boton("regresar","Deshacer último paso"):""}${!sala&&p.cobrado&&!cerrado&&!["enviado","en_camino","entregado"].includes(p.estado)?boton("cancelar","Cancelar pedido"):""}${!sala&&p.cobrado&&p.estado!=="reembolsado"?boton("reembolsar","Marcar reembolsado"):""}${sala&&!cerrado?boton("anular","Anular venta"):""}</div>
   </details>
   ${p.estado==="pendiente_transferencia"?`<p class="debe">Confirma solo si ya ves ${mxn(p.total)} en tu banco.</p><div class="acc">${boton("confirmarPago","Ya recibí el pago")}${boton("liberarApartado","No pagó: liberar la obra")}</div>`:""}
   ${conGuia?campoGuia:""}
   ${p.siguiente==="enviado"||p.siguiente==="listo_recoger"?`<label class="casilla"><input type="checkbox" name="aviso" checked> Avisar por correo</label>`:""}
   <div class="acc">${p.siguiente?boton("avanzar","Marcar: "+esc(nombre(p.siguiente))):""}${["enviado","en_camino"].includes(p.estado)?boton("guia","Guardar guía"):""}
    ${cerrado&&p.cobrado&&!p.devuelta?boton("devolver","Ya la tengo: volver a la venta"):""}
    ${p.enlace?`<a class="pill" href="${esc(p.enlace)}" target="_blank" rel="noopener">Ver como comprador</a>`:""}</div>
  </article>`;
}

function pinta(){
  document.querySelectorAll("[data-v]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===pestana));
  if(pestana==="reparto"){
    vista.innerHTML=datos.reparto.length?`<div class="pedido"><table><thead><tr><th>Beneficiario</th><th>Piezas</th><th>Ventas</th><th>Le toca</th></tr></thead><tbody>${datos.reparto.map(r=>`<tr><td>${esc(r.beneficiario)}</td><td>${r.piezas}</td><td>${mxn(r.ventas)}</td><td><b>${mxn(r.parte)}</b></td></tr>`).join("")}</tbody></table></div>
    <p class="mono mut">Ventas cobradas y no canceladas, sobre el precio de la obra: sin envío, comisión del cobrador ni impuestos. No registra pagos ya hechos a artistas.</p>`:`<p class="vacio">Todavía no hay ventas cobradas.</p>`;
  }else if(pestana==="sala"){
    vista.innerHTML=`<form class="pedido" id="sala"><h2>Vendida en sala o expo</h2><p>Márcala <b>antes</b> de cobrar en efectivo o terminal: sale de la tienda en línea al momento.</p>
     <div class="campos"><label>Obra<input list="obras" name="obra" required autocomplete="off"></label><label>Cantidad<input type="number" name="q" value="1" min="1" max="20"></label><label>Exposición o lugar<input type="text" name="exposicion" maxlength="80"></label></div>
     <datalist id="obras">${datos.enVenta.map(o=>`<option value="${esc(o.titulo+" · "+o.autor+" ["+o.h+"]")}">${mxn(o.precio)}</option>`).join("")}</datalist>
     <div class="acc"><button class="pill">Marcar como vendida</button></div></form>`;
    document.getElementById("sala").onsubmit=ev=>{ev.preventDefault();const f=ev.target.elements,m=f.obra.value.match(/\[([^\]]+)\]$/);
      if(!confirm("¿Marcar como vendida? "+f.obra.value))return;
      hacer("sala",{h:m?m[1]:"",q:+f.q.value,exposicion:f.exposicion.value},"Marcada como vendida.")};
  }else{
    const l=datos.pedidos.filter(p=>pestana==="todos"||porAtender(p));
    vista.innerHTML=l.length?l.map(tarjeta).join(""):`<p class="vacio">${pestana==="todos"?"Todavía no hay pedidos.":"Nada por atender."}</p>`;
  }
}
async function carga(){datos=await api("resumen");pinta()}
async function hacer(ruta,cuerpo,ok){
  try{const r=await api(ruta,cuerpo);msg.textContent=ok+(r.avisado?" Correo guardado en correos.txt (no se envía).":"")}
  catch(e){msg.textContent=ERRORES[e.message]||"No se pudo hacer el cambio."}
  await carga();
}
document.querySelector(".p-nav").onclick=e=>{const b=e.target.closest("[data-v]");if(b){pestana=b.dataset.v;msg.textContent="";carga()}};
vista.addEventListener("click",e=>{
  const b=e.target.closest("[data-acc]");if(!b)return;
  const t=b.closest(".pedido"),id=t.dataset.id,v=n=>t.querySelector(`[name=${n}]`),a=b.dataset.acc;
  const guia=v("paqueteria")?{paqueteria:v("paqueteria").value,numero:v("numero").value,url:v("url").value}:null;
  const aviso=v("aviso")?v("aviso").checked:true;
  if(a==="avanzar"){const pd=datos.pedidos.find(x=>x.id===id);
    if(pd&&pd.enmarcado&&pd.enmarcado.estado!=="cobrado"&&["enviado","listo_recoger"].includes(pd.siguiente)&&!confirm("Pidió enmarcado y aún no está "+(pd.enmarcado.estado==="cotizado"?"cobrado":"cotizado")+". ¿Entregar la obra de todos modos?"))return;}
  if(a==="avanzar")return hacer("avanzar",{id,de:t.dataset.de,guia,aviso},"Paso actualizado.");
  if(a==="confirmarPago"){if(!confirm("¿Ya está el dinero en tu banco? Se marca como vendida y se avisa a quien compró."))return;return hacer("confirmarPago",{id},"Pago confirmado.")}
  if(a==="liberarApartado"){if(!confirm("¿Liberar la obra? Vuelve a la venta."))return;return hacer("liberarApartado",{id},"Apartado liberado.")}
  if(a==="guia")return hacer("guia",{id,guia},"Guía guardada.");
  if(a==="envio")return hacer("envio",{id,monto:v("monto").value,cobrado:v("cobrado").checked},"Envío guardado.");
  if(a==="marco")return hacer("marco",{id,monto:v("marco").value,cobrado:v("marcoCobrado").checked},"Enmarcado guardado.");
  if(a==="regresar")return hacer("regresar",{id},"Paso deshecho.");
  if(a==="devolver")return confirm("¿Ya tienes la pieza de regreso? Volverá a la venta.")&&hacer("devolver",{id},"La pieza volvió a la venta.");
  if(a==="anular")return confirm("¿Anular la venta en sala? La pieza vuelve a la venta.")&&hacer("anular",{id},"Venta anulada.");
  if(a==="cancelar")return confirm("¿Cancelar el pedido? El dinero se devuelve aparte, en Stripe. Se avisa al comprador.")&&hacer("cerrar",{id,estado:"cancelado"},"Pedido cancelado.");
  if(a==="reembolsar")return confirm("Solo registra: el reembolso se hace en Stripe. ¿Ya lo hiciste?")&&hacer("cerrar",{id,estado:"reembolsado"},"Reembolso registrado.");
});
carga().catch(()=>{vista.innerHTML='<p class="vacio">No se pudo leer el panel.</p>'});
setInterval(()=>{if(!document.hidden&&pestana!=="sala"&&!vista.querySelector("details[open]")&&!vista.contains(document.activeElement))carga().catch(()=>{})},30000);
})();

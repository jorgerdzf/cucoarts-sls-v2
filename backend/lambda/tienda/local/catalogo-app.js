(function(){
"use strict";
const vista=document.getElementById("vista"),msg=document.getElementById("msg");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mxn=n=>"$"+Number(n).toLocaleString("es-MX")+" MXN";
const F={q:"",a:"",e:"",u:"",n:40};
let D=null;
const ERRORES={campo:e=>"Revisa este dato: "+e.campo+".",sin_cambios:()=>"No hay cambios por publicar.",
  pieza_cambio:e=>"No se publicó nada. Cambió mientras editabas (se vendió o alguien la está pagando): "+((e.obras||[]).join(", ")||"una obra")+". Ábrela, revísala y guarda de nuevo, o descarta su cambio.",
  sin_cli:()=>"Falta el programa de Amazon (AWS CLI) en esta computadora.",
  sin_aws:()=>"No se pudo conectar con Amazon. Revisa tu internet y vuelve a intentar.",
  sin_backend:()=>"El servidor en internet todavía no está preparado para recibir el catálogo (falta publicarlo una vez).",
  catalogo_malo:()=>"El catálogo de esta computadora tiene un error. No se subió nada.",
  plan_cambio:()=>"Algo cambió desde que revisaste. Abre de nuevo «Subir a internet».",
  bloqueado:e=>"No se subió nada. "+(e.bloqueos||[]).join(" "),
  subiendo:()=>"Ya hay una subida en curso.",
  sin_respaldo:()=>"Todavía no hay una versión anterior.",
  obra_desconocida:()=>"Esa obra ya no está en el catálogo.",
  sin_foto:()=>"Agrega al menos una foto, o marca la obra como Oculta.",
  foto_tipo:()=>"Ese archivo no es una foto JPG, PNG o WebP. Si viene de un iPhone en formato HEIC, expórtala como JPG.",
  foto_grande:()=>"La foto pesa más de 30 MB. Usa una versión más ligera.",
  foto_chica:()=>"La foto es muy pequeña: el lado largo debe medir al menos 800 píxeles.",
  foto_ilegible:()=>"No se pudo abrir esa foto. Prueba con otra copia.",
  sin_python:()=>"Falta Python en esta computadora para preparar las fotos.",
  sin_pillow:()=>"Falta un complemento para las fotos. En una ventana de comandos: python -m pip install Pillow"};
const TIPOS=[["","Elegir…"],["pintura","Pintura"],["acuarela","Acuarela"],["dibujo","Dibujo"],["grabado","Grabado"],["serigrafia","Serigrafía"],["escultura","Escultura"],["papel","Obra sobre papel"],["mixta","Técnica mixta"],["urbano","Arte urbano"],["objeto","Arte-objeto"],["playeras","Playeras"]];

async function api(ruta,cuerpo){
  const r=await fetch("/api/catalogo/"+ruta,{method:cuerpo?"POST":"GET",headers:{"X-Panel":"1",...(cuerpo?{"Content-Type":"application/json"}:{})},body:cuerpo?JSON.stringify(cuerpo):undefined});
  const j=await r.json();if(!j.ok)throw Object.assign(new Error(j.error),{datos:j});return j;
}
const fallo=e=>ERRORES[e.message]?ERRORES[e.message](e.datos||{}):"No se pudo. Revisa que la ventana negra del panel siga abierta.";
const miniatura=u=>u?u.replace("/fotos/v1/web/","/fotos/v1/w360/"):null;
const nombre=s=>(D.artistas.find(a=>a.s===s)||{}).n||"";
const opciones=(l,v,todo)=>(todo!==undefined?`<option value="">${todo}</option>`:"")+l.map(([k,n])=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(n)}</option>`).join("");
async function carga(){D=await api("lista");document.getElementById("bPub").textContent=`Publicar (${D.pendientes.length})`}
const sinAcentos=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();

function lista(){
  vista.innerHTML=`<div class="filtros-c">
    <input id="q" type="search" placeholder="Buscar por título" aria-label="Buscar por título" value="${esc(F.q)}">
    <select id="a" aria-label="Artista">${opciones(D.artistas.map(a=>[a.s,a.n]),F.a,"Todos los artistas")}</select>
    <select id="e" aria-label="Estado">${opciones([["disponible","Disponibles"],["vendida","Vendidas"],["oculta","Ocultas"],["apartada","Apartadas"]],F.e,"Cualquier estado")}</select>
    <select id="u" aria-label="Ubicación">${opciones([["fuera","Fuera de México"],["mx","En México"]],F.u,"Cualquier ubicación")}</select></div>
    <p class="mono mut" id="n"></p><ul class="obras-c" id="l"></ul><div class="mas" id="mas"></div>`;
  const pinta=()=>{
    const l=D.obras.filter(o=>(!F.q||sinAcentos(o.t).includes(sinAcentos(F.q)))&&(!F.a||o.a===F.a)&&(!F.e||o.estado===F.e)&&(!F.u||(F.u==="fuera")===!!o.ubic));
    document.getElementById("n").textContent=`${l.length} de ${D.obras.length} obras · base del ${D.generado}`;
    document.getElementById("l").innerHTML=l.slice(0,F.n).map(o=>`<li class="obra-c">${o.fotos[0]?`<img src="${esc(miniatura(o.fotos[0]))}" alt="" loading="lazy">`:'<span class="sin-foto"></span>'}
      <div><b>${esc(o.t)}</b><small class="mono mut">${esc(nombre(o.a))} · ${mxn(o.precio)}</small><span class="et ${esc(o.estado)}">${esc(o.estado)}</span>${o.ubic?`<span class="et">${esc(o.ubic)}</span>`:""}${o.pendiente?`<span class="et cambio">${o.nueva?"nueva, ":""}sin publicar</span>`:""}</div>
      <button type="button" class="pill" data-h="${esc(o.h)}" aria-label="Editar ${esc(o.t)}">Editar</button></li>`).join("");
    const mas=document.getElementById("mas");
    mas.innerHTML=l.length>F.n?`<button type="button" class="pill">Ver más (${l.length-F.n})</button>`:"";
    if(l.length>F.n)mas.firstChild.onclick=()=>{F.n+=40;pinta()};
  };
  for(const k of ["q","a","e","u"])document.getElementById(k).oninput=ev=>{F[k]=ev.target.value;F.n=40;pinta()};
  document.getElementById("l").onclick=ev=>{const h=ev.target.dataset.h;if(h){msg.textContent="";editar(D.obras.find(o=>o.h===h))}};
  pinta();
}

const NUEVA={h:null,t:"",a:"",precio:"",tecnica:"",cat:"",medidas:"",marco:"",hecho:"",ubic:"",estado:"disponible",estadoHoy:null,unidades:1,fotos:[],nueva:true};
function editar(orig){
  const o=orig||NUEVA,fotos=[...o.fotos];
  let subiendo=false;
  const campo=(id,n,v,extra="")=>`<label>${n}<input name="${id}" value="${esc(v)}" ${extra}></label>`;
  const elige=(id,n,l,v,extra="")=>`<label>${n}<select name="${id}" ${extra}>${opciones(l,v)}</select></label>`;
  const fuera=o.ubic===""?"":o.ubic==="París, Francia"?o.ubic:"otra";
  const artistas=[...(o.a?[]:[["","Elegir…"]]),...D.artistas.map(a=>[a.s,a.n]),["+","+ Artista nuevo"]];
  vista.innerHTML=`<h2>${o.h?esc(o.t):"Obra nueva"}</h2><form id="f">
  <div class="caja"><h2>Fotos</h2><div class="fotos-c" id="fotos"></div>
    <label class="pill subir">Agregar fotos<input type="file" id="arch" accept="image/jpeg,image/png,image/webp" multiple></label>
    <p class="mono mut">La primera es la portada. JPG, PNG o WebP.</p><p id="subida" role="status"></p></div>
  <div class="caja"><h2>Datos de la obra</h2><div class="dos">
    ${campo("t","Título",o.t,'required maxlength="120"')}
    ${elige("a","Artista",artistas,o.a,"required")}
    ${campo("precio","Precio (MXN)",o.precio,'type="number" inputmode="numeric" min="1" step="1" required')}
    ${o.tallas?`<label><input type="checkbox" name="sobrePedido"${o.sobrePedido?" checked":""}> Sobre pedido (10 días hábiles, sin tope de existencias)</label>`:""}${o.tallas?Object.entries(o.tallas).map(([t,n])=>campo("talla_"+t,"Existencias talla "+t,n,'type="number" inputmode="numeric" min="0" max="999" step="1" required')).join(""):campo("unidades","Piezas disponibles",o.unidades,'type="number" inputmode="numeric" min="0" max="999" step="1" required')}
    ${elige("cat","Tipo de obra",o.tallas?TIPOS:TIPOS.filter(x=>x[0]!=="playeras"),o.cat,o.h?"":"required")}
    ${campo("tecnica","Técnica",o.tecnica,'maxlength="200" placeholder="Óleo sobre tela"')}
    ${campo("medidas","Medidas (ej. 40 × 50 cm)",o.medidas,'maxlength="120"')}
    ${elige("marco","Marco",[["","Sin dato"],["incluido","Incluido"],["no incluido","No incluido"],["opcional","Opcional"]],o.marco)}
    ${campo("hecho","Hecho en",o.hecho,'maxlength="120"')}</div>
    <fieldset id="nuevoArtista" hidden disabled><legend>Artista nuevo</legend><div class="dos">
      ${campo("an","Nombre","",'required maxlength="80"')}${campo("au","Ciudad (opcional)","",'maxlength="80"')}${campo("ai","Instagram (opcional)","",'maxlength="40"')}
      <label>Semblanza (opcional)<textarea name="as" rows="4" maxlength="1200"></textarea></label></div></fieldset></div>
  <div class="caja estados"><h2>Cómo aparece en la tienda</h2>
    ${o.estadoHoy==="apartada"?"<p>Alguien la está pagando ahora. No cambies su estado.</p>":""}
    ${[["disponible","Disponible (se puede comprar)"],["vendida","Vendida (queda en el archivo)"],["oculta","Oculta (no se ve; no se borra)"]].map(([v,n])=>`<label><input type="radio" name="estado" value="${v}"${o.estado===v?" checked":""}> ${n}</label>`).join("")}</div>
  <div class="caja"><h2>¿Dónde está la obra?</h2><div class="dos">
    ${elige("donde","Ubicación",[["","México (envío normal)"],["París, Francia","París, Francia"],["otra","Otra ciudad fuera de México"]],fuera)}
    <label id="otra">Ciudad y país<input name="otra" value="${esc(fuera==="otra"?o.ubic:"")}" maxlength="120"></label></div>
    <p class="mono mut" id="nota">Fuera de México no se cobra en línea: la tienda muestra «Cotizar envío».</p></div>
  <div class="barra-c"><button class="pill" type="submit" id="guardar">Guardar borrador</button><button class="pill" type="button" id="volver">Cancelar</button>${o.pendiente?`<button class="pill" type="button" id="descartar">${o.nueva?"Borrar esta obra nueva":"Descartar su borrador"}</button>`:""}</div></form>`;
  const f=document.getElementById("f"),el=f.elements,caja=document.getElementById("fotos");
  const pintaFotos=()=>{
    caja.innerHTML=fotos.length?fotos.map((u,i)=>`<figure><img src="${esc(miniatura(u))}" alt="Foto ${i+1}"><figcaption class="mono">${i?"Foto "+(i+1):"Portada"}</figcaption>
      <div>${i?`<button type="button" data-i="${i}" data-v="-1" aria-label="Mover foto ${i+1} antes">←</button>`:""}${i<fotos.length-1?`<button type="button" data-i="${i}" data-v="1" aria-label="Mover foto ${i+1} después">→</button>`:""}<button type="button" data-i="${i}" data-v="0" aria-label="Quitar foto ${i+1}">Quitar</button></div></figure>`).join(""):'<p class="mut">Todavía no hay fotos.</p>';
  };
  caja.onclick=ev=>{const b=ev.target.closest("[data-i]");if(!b)return;const i=+b.dataset.i,v=+b.dataset.v;
    if(!v)fotos.splice(i,1);else[fotos[i],fotos[i+v]]=[fotos[i+v],fotos[i]];
    pintaFotos();(caja.querySelector(`[data-i="${Math.min(i+v,fotos.length-1)}"]`)||document.getElementById("arch")).focus()};
  /* se suben de una en una, para que un error diga cuál fue */
  document.getElementById("arch").onchange=async ev=>{
    const lote=[...ev.target.files],av=document.getElementById("subida"),malas=[],g=document.getElementById("guardar");ev.target.value="";
    subiendo=true;g.disabled=true;
    for(let i=0;i<lote.length;i++){
      av.textContent=`Preparando foto ${i+1} de ${lote.length}…`;
      try{
        if(fotos.length>=12){malas.push(lote[i].name+": máximo 12 fotos por obra.");continue}
        const r=await fetch("/api/catalogo/foto",{method:"POST",headers:{"X-Panel":"1","Content-Type":"application/octet-stream"},body:lote[i]});
        const j=await r.json();if(!j.ok)throw Object.assign(new Error(j.error),{datos:j});
        fotos.push(j.u);pintaFotos();
      }catch(e){malas.push(lote[i].name+": "+fallo(e))}
    }
    av.textContent=malas.join(" ");subiendo=false;g.disabled=false;
  };
  const ajusta=()=>{
    document.getElementById("otra").hidden=el.donde.value!=="otra";el.otra.required=el.donde.value==="otra";document.getElementById("nota").hidden=!el.donde.value;
    const na=document.getElementById("nuevoArtista");na.hidden=na.disabled=el.a.value!=="+";
  };
  el.donde.onchange=el.a.onchange=ajusta;ajusta();pintaFotos();
  /* al volver a disponible se propone una pieza */
  f.querySelectorAll("[name=estado]").forEach(r=>r.onchange=()=>{if(o.tallas)return;if(r.value==="disponible"&&+el.unidades.value<1)el.unidades.value=1;if(r.value==="vendida")el.unidades.value=0});
  document.getElementById("volver").onclick=()=>{lista();scrollTo(0,0)};
  /* sobre pedido: no se capturan existencias ni se marca vendida */
  if(o.tallas){const sp=el.sobrePedido,alterna=()=>{Object.keys(o.tallas).forEach(t=>{const i=el["talla_"+t];i.disabled=sp.checked;i.closest("label").hidden=sp.checked});const v=f.querySelector("[name=estado][value=vendida]");v.disabled=sp.checked;if(sp.checked&&v.checked)f.querySelector("[name=estado][value=disponible]").checked=true};sp.onchange=alterna;alterna()}
  const d=document.getElementById("descartar");
  if(d)d.onclick=async()=>{if(o.nueva&&!confirm("¿Borrar esta obra que todavía no se publica?"))return;try{await api("descartar",{h:o.h});await carga();msg.textContent="Borrador descartado."}catch(e){msg.textContent=fallo(e)}lista()};
  f.onsubmit=async ev=>{
    ev.preventDefault();if(subiendo)return;
    const campos={fotos};
    for(const k of ["t","a","tecnica","cat","medidas","marco","hecho","precio",...(o.tallas?[]:["unidades"])])campos[k]=el[k].value;
    if(o.tallas)campos.sobrePedido=el.sobrePedido.checked;
    if(o.tallas&&!campos.sobrePedido)campos.tallas=Object.fromEntries(Object.keys(o.tallas).map(t=>[t,el["talla_"+t].value]));
    campos.ubic=el.donde.value==="otra"?el.otra.value:el.donde.value;
    const e=f.querySelector("[name=estado]:checked");if(e)campos.estado=e.value;
    if(e&&e.value==="disponible"&&o.estadoHoy==="vendida"&&!confirm("Esta obra figura como vendida. ¿Seguro que la tienes y vuelve a la venta?"))return;
    const artistaNuevo=el.a.value==="+"?{nombre:el.an.value,ubicacion:el.au.value,ig:el.ai.value,intro:el.as.value}:undefined;
    if(artistaNuevo)delete campos.a;
    try{const r=await api("guardar",{h:o.h,campos,artistaNuevo});await carga();msg.textContent=r.sinCambios?"No cambiaste nada.":"Borrador guardado. Falta publicar.";lista();scrollTo(0,0)}
    catch(x){msg.textContent=fallo(x)}
  };
  scrollTo(0,0);
}

function publicar(){
  const p=D.pendientes;
  vista.innerHTML=`<h2>Revisar y publicar</h2><div class="caja">${p.length?p.map(c=>`<p><b>${esc(c.t)}</b><br><span class="mono mut">${c.cambios.map(esc).join("<br>")}</span><br><button type="button" class="liga" data-d="${esc(c.h)}" aria-label="Descartar cambio de ${esc(c.t)}">Descartar</button></p>`).join(""):"<p>No hay cambios pendientes.</p>"}</div>
    <div class="barra-c">${p.length?'<button class="pill" type="button" id="si">Publicar en la tienda</button>':""}<button class="pill" type="button" id="volver">Volver</button></div>`;
  document.getElementById("volver").onclick=()=>{lista();scrollTo(0,0)};
  vista.querySelectorAll("[data-d]").forEach(b=>b.onclick=async()=>{try{await api("descartar",{h:b.dataset.d});await carga()}catch(e){msg.textContent=fallo(e)}publicar()});
  const si=document.getElementById("si");
  if(si)si.onclick=async()=>{
    si.disabled=true;
    try{const r=await api("publicar",{});await carga();msg.textContent=`Publicado: ${r.publicadas} ${r.publicadas===1?"obra":"obras"}. Recarga la tienda para verlo.`;lista()}
    catch(e){msg.textContent=fallo(e);si.disabled=false}
  };
  scrollTo(0,0);
}

async function internet(){
  msg.textContent="";
  vista.innerHTML='<h2>Subir a internet</h2><p role="status">Comparando con lo que está en internet…</p>';
  let p;
  try{await carga();p=await api("nube")}catch(e){vista.innerHTML=`<h2>Subir a internet</h2><p role="alert">${esc(fallo(e))}</p>`;return}
  const real=p.modo==="real",pend=D.pendientes.length;
  vista.innerHTML=`<h2>Subir a internet</h2>
  <div class="caja"><p><b>Tienda en internet: ${real?"MODO REAL (cobra de verdad)":"modo de prueba (no cobra)"}</b></p>
    ${pend?`<p class="alerta">Tienes ${pend} borrador(es) sin publicar aquí: no se suben.</p>`:""}
    ${p.bloqueos.map(x=>`<p class="alerta">${esc(x)}</p>`).join("")}${p.avisos.map(x=>`<p class="mono mut">${esc(x)}</p>`).join("")}</div>
  <div class="caja"><h2>${p.cambios.length?`Van a cambiar ${p.cambios.length} obra(s)`:"El catálogo ya está igual"}</h2>
    ${p.cambios.map(c=>`<p><b>${esc(c.t)}</b><br><span class="mono mut">${c.cambios.map(esc).join("<br>")}</span></p>`).join("")}
    <p class="mono mut">${p.fotos?p.fotos+" foto(s) nueva(s). ":""}${p.cambios.length?"":"Puedes subir de todos modos para actualizar las páginas de las obras."}</p></div>
  <div class="barra-c">${p.bloqueos.length?"":'<button class="pill" type="button" id="subirYa">Subir a internet</button>'}<button class="pill" type="button" id="volver">Volver</button>${p.hayAnterior?'<button class="pill" type="button" id="regresar">Cargar la versión anterior</button>':""}</div>`;
  document.getElementById("volver").onclick=()=>{lista();scrollTo(0,0)};
  const s=document.getElementById("subirYa");
  if(s)s.onclick=async()=>{
    if(!confirm(`Esto cambia la tienda que ve la gente${real?", que cobra de verdad":""}. ¿Subir ${p.cambios.length} cambio(s)?`))return;
    s.disabled=true;msg.textContent="Subiendo… no cierres la ventana negra.";
    try{const r=await api("subir",{huella:p.huella});await internet();msg.textContent=`Listo: en internet en cerca de 1 minuto (${r.publicadas} cambios, ${r.fotos} fotos).${r.catalogos?` Catálogos de Google y Meta: ${r.catalogos.productos} obras.`:" Los catálogos de Google y Meta no se actualizaron; vuelve a subir o avisa."}`}
    catch(e){await internet();msg.textContent=fallo(e)}
  };
  const g=document.getElementById("regresar");
  if(g)g.onclick=async()=>{
    if(!confirm("Carga en este panel la versión que había antes de la última subida y descarta tus borradores. Nada cambia en internet hasta que la subas. ¿Continuar?"))return;
    try{await api("regresar",{});await internet();msg.textContent="Versión anterior cargada. Revisa y súbela."}catch(e){msg.textContent=fallo(e)}
  };
  scrollTo(0,0);
}

document.getElementById("bNube").onclick=internet;
document.getElementById("bNueva").onclick=async()=>{msg.textContent="";await carga();editar()};
document.getElementById("bLista").onclick=async()=>{msg.textContent="";await carga();lista()};
document.getElementById("bPub").onclick=async()=>{msg.textContent="";await carga();publicar()};
carga().then(lista).catch(e=>{msg.textContent=fallo(e)});
})();

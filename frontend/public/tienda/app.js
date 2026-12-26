/* Prototipo de diseño de la tienda propia: sin carrito ni pagos. Todo dato sale de datos.js; lo que falta se omite. */
(function(){
"use strict";
const D=window.CUCO, A=D.artistas, O=D.obras.filter(o=>!o.oculta), H=D.husky, C=window.Carrito;
const {tr,dato}=I18N;
/* inglés: semblanzas y exposición se cambian una vez; técnica y medidas, al pintarlas (hay reglas que leen el español) */
if(I18N.en){
  const X=I18N.extra;
  for(const s in A)Object.assign(A[s],X.artistas[s]||{});
  Object.assign(H,X.husky);
  Object.values(A).forEach(a=>a.murales.forEach(m=>m.donde=dato(m.donde)));
}
/* artistas con página propia (tienda/perfiles.js); la colección de la casa y los nuevos del panel siguen en la tienda */
const PERFILES=window.CUCO_PERFILES||[];
const perfil=s=>PERFILES.includes(s)?(I18N.en?"/en":"")+"/artistas/"+s:"";
const hrefArtista=s=>perfil(s)||"#/artista/"+s;
const agotada=o=>tr(o.apartada?"Apartada":o.tallas?"Agotada":"Ya encontró casa");
const autorDe=o=>dato(slugNombre(o));
const altDe=o=>tr("{t}, de {a}",{t:o.t,a:autorDe(o)});
const main=document.getElementById("contenido");
const porId=new Map(O.map(o=>[o.h,o]));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mxn=n=>"$"+n.toLocaleString("en-US")+" MXN";
/* Copias más ligeras de cada foto, sin recorte (foto.js). */
const img=Foto.url;
const slugNombre=o=>o.autor||A[o.a].nombre;
/* src + srcset: el navegador pide solo el ancho que la pantalla necesita (el mayor es el de siempre) */
/* r < 1 solo en la rejilla: una foto vertical ocupa menos ancho dentro del cuadro y se pide más chica (sin recorte) */
/* prop = ancho/alto de la foto: con fotos propias se declara el ancho real de cada archivo («web» mide 1200 de lado largo) */
const fuentes=(u,anchos,sizes,r=1,prop=1)=>{
  let lista=anchos.map(w=>[img(u,Math.round(w*r)),w]);
  if(Foto.propia(u)){
    const grande=Math.round(1200*Math.min(1,prop||1));
    lista=[360,540,800].concat(anchos[anchos.length-1]>800&&grande>800?[grande]:[]).map(w=>[img(u,w),Math.round(w/r)]);
  }
  return `src="${esc(lista[lista.length-1][0])}" srcset="${lista.map(([f,w])=>esc(f)+" "+w+"w").join(",")}" sizes="${sizes}" decoding="async"`;
};
/* medidas reales de .rejilla: 2 columnas, 3 desde 700 px y 4 desde 1040 px */
const TAM_REJILLA="(min-width:1180px) 272px, (min-width:1040px) 23vw, (min-width:700px) 31vw, calc(50vw - 22px)";

/* «Pieza única»: hecha a mano (no impresa) y con 1 en inventario. Regla derivada: la confirma Rob. */
const MANO=["pintura","acuarela","dibujo","papel","mixta","escultura","urbano"];
const esUnica=o=>!o.impresa&&MANO.includes(o.cat)&&o.stock===1;
function tipoPieza(o){
  if(o.impresa){
    const serie=o.cert&&/serie/i.test(o.cert.sello)?o.cert.sello:o.edicion?"Edición "+o.edicion:"";
    return serie?tr("Obra gráfica")+" · "+(o.cert&&/serie/i.test(o.cert.sello)?dato(serie):tr("Edición {n}",{n:o.edicion})):tr("Obra gráfica");
  }
  return esUnica(o)?tr("Pieza única"):null;
}
const corta=o=>o.disp&&o.impresa?tr("Gráfica"):""; /* en la rejilla solo se marca la excepción; "Pieza única" se dice en la ficha */

/* ---------- tema ---------- */
const btnTema=document.getElementById("tema"), raiz=document.documentElement;
const oscuro=()=>raiz.dataset.theme?raiz.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches;
const pintaTema=()=>{btnTema.textContent=tr(oscuro()?"Modo día":"Modo noche")};
btnTema.onclick=()=>{const n=oscuro()?"light":"dark";raiz.dataset.theme=n;try{localStorage.setItem("cucoarts-theme",n)}catch(e){}pintaTema()};
addEventListener("storage",e=>{if(e.key==="cucoarts-theme"&&e.newValue){raiz.dataset.theme=e.newValue;pintaTema()}});
pintaTema();
document.getElementById("corte").textContent=tr("Datos del catálogo al {f} · el precio y la disponibilidad oficiales son los de la tienda",{f:D.generado});

/* playeras sobre pedido: sin existencias ni «agotada» */
const sobrePedido=()=>tr("Sobre pedido · 10 días hábiles");
const hayTalla=(o,t)=>o.sobrePedido||o.tallas[t]>0;

/* ---------- piezas comunes ---------- */
const tarjeta=(o,i)=>`<li class="obra"><a href="#/obra/${esc(o.h)}">
 <div class="marco-img">${o.imgs[0]?`<img ${i<6?(i<2?'fetchpriority="high"':""):'loading="lazy" fetchpriority="low"'} ${fuentes(o.imgs[0].u,[360,533,600],TAM_REJILLA,Math.min(1,o.imgs[0].w/o.imgs[0].h||1))} alt="${esc(altDe(o))}">`:""}</div>
 <h3>${esc(o.t)}</h3><span class="autor">${esc(autorDe(o))}</span>
 <span class="dato"><span${o.disp?"":' class="casa"'}>${o.disp?mxn(o.precio):agotada(o)}</span>${corta(o)?`<span class="unica">${corta(o)}</span>`:""}</span>${o.sobrePedido?`<span class="sobre">${sobrePedido()}</span>`:""}</a></li>`;
const rejilla=l=>`<ul class="rejilla">${l.map(tarjeta).join("")}</ul>`;

/* ---------- 1. catálogo ---------- */
const F={a:"",t:"",s:"",p:"",d:true,orden:"mezcla",abierto:false,n:24,y:0,azar:null};
const TEC={pintura:"Pintura",acuarela:"Acuarela",dibujo:"Dibujo",grabado:"Grabado",serigrafia:"Serigrafía",escultura:"Escultura",papel:"Obra sobre papel",mixta:"Técnica mixta",urbano:"Arte urbano",objeto:"Arte-objeto",playeras:"Playeras"};
const TAM={ch:["Pequeña (hasta 40 cm)",m=>m<=40],md:["Mediana (41 a 80 cm)",m=>m>40&&m<=80],gd:["Grande (más de 80 cm)",m=>m>80]};
const PRE={a:["Hasta $1,000",p=>p<=1000],b:["$1,001 a $3,000",p=>p>1000&&p<=3000],c:["$3,001 a $10,000",p=>p>3000&&p<=10000],d:["Más de $10,000",p=>p>10000]};
/* mezcla: una obra de cada artista por ronda, para que el primer vistazo muestre variedad */
const MEZCLA=(()=>{const g=new Map();[...O].sort((x,y)=>y.fecha.localeCompare(x.fecha)).forEach(o=>{if(!g.has(o.a))g.set(o.a,[]);g.get(o.a).push(o)});const r=[],l=[...g.values()];for(let i=0;r.length<O.length;i++)l.forEach(v=>v[i]&&r.push(v[i]));return r})();
function filtrar(){
  const l=(F.azar||MEZCLA).filter(o=>(!F.a||o.a===F.a)&&(!F.t||o.cat===F.t)&&(!F.d||o.disp)&&(!F.p||PRE[F.p][1](o.precio))&&(!F.s||(o.dims&&TAM[F.s][1](Math.max(o.dims.w,o.dims.h)))));
  if(F.orden==="menor")l.sort((x,y)=>x.precio-y.precio);
  if(F.orden==="mayor")l.sort((x,y)=>y.precio-x.precio);
  return l;
}
const opciones=(pares,v,todo)=>(todo?`<option value="">${todo}</option>`:"")+pares.map(([k,n])=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(n)}</option>`).join("");
/* Frases bajo el título: rotan cada 6 s. La base para editar está en TIENDA_PROPIA/frases_tienda.md. */
const FRASES=["De artistas de aquí. Encuentra la pieza que te late.", "Tu primera obra puede ser de alguien de aquí.", "El arte de aquí también se puede ir contigo.", "Conoce a quien crea aquí y llévate algo suyo.", "Date una vuelta. Tu tesoro puede estar aquí.", "Hay algo aquí que todavía no sabes que quieres.", "Busca con calma, hasta que una te haga ojitos.", "Descubre talento que quizá no conocías.", "Comprar arte local es echarle la mano a quien crea.", "Que el talento de aquí siga creando.", "Apuéstale a la gente que crea en tu ciudad.", "Apoya el arte local y disfrútalo en casa.", "Llévate un pedacito de la ciudad.", "Monterrey también se cuelga en la pared.", "Entre cerros y barrios hay mucho por descubrir.", "Orgullo regio, en arte.", "Regala algo con sello de aquí.", "Para quien ya lo tiene todo, arte de Monterrey.", "Un pedacito de Monterrey para quien está lejos.", "Esa pared en blanco ya te está pidiendo algo.", "Haz espacio para el arte.", "Que tu casa hable también de tu ciudad."];
FRASES.forEach((f,i)=>FRASES[i]=tr(f));
let iFrase=Math.floor(Math.random()*FRASES.length);
if(!matchMedia("(prefers-reduced-motion:reduce)").matches)setInterval(()=>{
  const p=document.getElementById("frase");if(!p||document.hidden)return;
  p.classList.add("fuera");
  setTimeout(()=>{iFrase=(iFrase+1)%FRASES.length;p.textContent=FRASES[iFrase];p.classList.remove("fuera")},350);
},6000);
function catalogo(){
  const arts=Object.values(A).sort((x,y)=>x.nombre.localeCompare(y.nombre,"es")).map(a=>[a.slug,a.nombre]);
  const cats=Object.entries(TEC).filter(([k])=>O.some(o=>o.cat===k)).map(([k,n])=>[k,tr(n)]);
  main.innerHTML=`<div class="cabeza"><h1>${tr("Arte original de Monterrey")}</h1><p class="mono mut frase" id="frase">${FRASES[iFrase]}</p></div>
  <div class="herram"><button class="pill" type="button" id="bFil" aria-expanded="${F.abierto}" aria-controls="fil"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h10M17 7h4M3 17h4M11 17h10"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg><span>${tr("Filtrar")}</span><b class="n" hidden></b></button><span class="cuenta-obras" id="cuenta" role="status"></span><button class="pill" type="button" id="bAzar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3c5 0 7 10 12 10h3M3 17h3c5 0 7-10 12-10h3M18 4l3 3-3 3M18 14l3 3-3 3"/></svg><span>${tr("Revolver")}</span></button><button class="pill" type="button" id="bLim" hidden>${tr("Quitar filtros")}</button></div>
  <form class="filtros" id="fil" ${F.abierto?"":"hidden"}>
   <div class="campo"><label for="fa">${tr("Artista")}</label><select id="fa" name="a">${opciones(arts,F.a,tr("Todos"))}</select></div>
   <div class="campo"><label for="ft">${tr("Técnica")}</label><select id="ft" name="t">${opciones(cats,F.t,tr("Todas"))}</select></div>
   <div class="campo"><label for="fs">${tr("Tamaño")}</label><select id="fs" name="s">${opciones(Object.entries(TAM).map(([k,v])=>[k,tr(v[0])]),F.s,tr("Todos"))}</select></div>
   <div class="campo"><label for="fp">${tr("Precio")}</label><select id="fp" name="p">${opciones(Object.entries(PRE).map(([k,v])=>[k,tr(v[0])]),F.p,tr("Cualquiera"))}</select></div>
   <div class="campo"><label for="fo">${tr("Orden")}</label><select id="fo" name="orden">${opciones([["mezcla",tr("Variado")],["menor",tr("Precio: menor a mayor")],["mayor",tr("Precio: mayor a menor")]],F.orden)}</select></div>
   <label class="check"><input type="checkbox" name="d" ${F.d?"checked":""}> ${tr("Solo disponibles")}</label>
  </form><div id="res"></div>${vendidas().length?`<p class="al-archivo"><a href="#/archivo">${tr("Archivo: {n} obras que ya encontraron casa →",{n:vendidas().length})}</a></p>`:""}`;
  const form=document.getElementById("fil"),bf=document.getElementById("bFil"),bl=document.getElementById("bLim"),res=document.getElementById("res");
  const pinta=()=>{
    const l=filtrar(),n=[F.a,F.t,F.s,F.p].filter(Boolean).length+(F.d?0:1);
    const bn=bf.querySelector(".n");bn.textContent=n;bn.hidden=!n;bf.setAttribute("aria-label",n?tr(n===1?"Filtrar, {n} filtro activo":"Filtrar, {n} filtros activos",{n}):tr("Filtrar"));bl.hidden=!n;
    document.getElementById("cuenta").innerHTML=`<b>${l.length}</b> <small>${tr(l.length===1?"obra":"obras")}</small>`;
    res.innerHTML=l.length?rejilla(l.slice(0,F.n))+(l.length>F.n?`<div class="mas"><button class="pill" type="button" id="bMas">${tr("Ver más ({n})",{n:l.length-F.n})}</button></div>`:""):`<p class="vacio">${tr("No hay obra con esa combinación. Quita un filtro para ver más.")}</p>`;
    const m=document.getElementById("bMas");if(m)m.onclick=()=>{const i=F.n;F.n+=24;pinta();res.querySelectorAll(".obra a")[i]?.focus({preventScroll:true})};
  };
  bf.onclick=()=>{F.abierto=!F.abierto;form.hidden=!F.abierto;bf.setAttribute("aria-expanded",F.abierto)};
  document.getElementById("bAzar").onclick=()=>{const l=[...O];for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}Object.assign(F,{azar:l,orden:"mezcla",n:24});form.elements.orden.value="mezcla";pinta()};
  bl.onclick=()=>{Object.assign(F,{a:"",t:"",s:"",p:"",d:true,n:24});catalogo()};
  form.onchange=e=>{const c=e.target;F[c.name]=c.type==="checkbox"?c.checked:c.value;F.n=24;pinta()};
  form.onsubmit=e=>e.preventDefault();
  pinta();
  return tr("Obras");
}

/* ---------- archivo ---------- */
const vendidas=()=>O.filter(o=>!o.disp&&!o.apartada&&!o.tallas).sort((x,y)=>y.fecha.localeCompare(x.fecha));
function archivo(){
  const l=vendidas();
  main.innerHTML=`<div class="migas mono"><a href="#/">${tr("← Obras disponibles")}</a></div><div class="cabeza"><h1>${tr("Archivo")}</h1><p class="mono mut">${tr("{n} obras que ya encontraron casa. Aquí se quedan, con su ficha y su historia.",{n:l.length})}</p></div>${rejilla(l)}`;
  return tr("Archivo");
}

/* ---------- playeras ---------- */
function playeras(){
  const l=O.filter(o=>o.tallas).sort((x,y)=>y.disp-x.disp);
  main.innerHTML=`<div class="cabeza"><h1>${tr("Playeras")}</h1><p class="mono mut">${tr("Arte de aquí para llevar puesto")}</p></div>${l.length?rejilla(l):`<p class="vacio">${tr("Por ahora no hay playeras.")}</p>`}`;
  return tr("Playeras");
}
/* selector de talla: la agotada se ve, pero no se puede elegir; si solo queda una, ya viene elegida */
const estadoTalla=(o,t)=>o.sobrePedido?tr("Talla {t}",{t}):tr("{n} disponibles en talla {t}",{n:o.tallas[t],t});
function tallas(o){
  const l=Object.entries(o.tallas),hay=l.filter(([t])=>hayTalla(o,t)),una=hay.length===1?hay[0]:null;
  return `<fieldset class="tallas"><legend>${tr("Talla")}</legend><div>${l.map(([t,n])=>`<label><input type="radio" name="talla" value="${esc(t)}"${hayTalla(o,t)?"":" disabled"}${una&&una[0]===t?" checked":""}><span>${esc(t)}${hayTalla(o,t)?"":`<span class="sr"> ${tr("Agotada")}</span>`}</span></label>`).join("")}</div>
   <p class="mono mut" id="tallaEstado" role="status">${una?estadoTalla(o,una[0]):tr("Elige tu talla")}</p></fieldset>`;
}
main.addEventListener("change",e=>{
  if(e.target.name!=="talla")return;
  const o=porId.get(decodeURIComponent(location.hash.split("/")[2]||""));
  if(o&&o.tallas)document.getElementById("tallaEstado").textContent=estadoTalla(o,e.target.value);
});

/* ---------- conexiones ---------- */
const quieto=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
const HOY=new Date().toLocaleDateString("sv-SE");
const fecha=iso=>new Date(iso+"T12:00:00").toLocaleDateString(I18N.local,{day:"numeric",month:"short",year:"numeric"}).replace(/ de |\./g," ").replace(/\s+/g," ");
/* Nunca presentar un evento pasado como próximo. Sin fecha de cierre segura, solo se dice desde cuándo. */
function cuando(e){
  if(e.inicio>HOY)return tr("Próximo · {f}",{f:fecha(e.inicio)});
  if(e.fin&&e.fin<HOY&&!e.incierto)return tr("Ya pasó · {f}",{f:fecha(e.fin)});
  if(e.fin&&e.fin>=HOY)return tr("En exhibición · desde el {f}",{f:fecha(e.inicio)});
  return fecha(e.inicio);
}
const vigente=e=>e.inicio>HOY||!!(e.fin&&e.fin>=HOY);
const enlaceVisto=(url,titulo,sub,clase)=>`<li><a class="${clase||""}" href="${esc(url)}"${url.startsWith("#")?"":' target="_blank" rel="noopener"'}><b>${esc(titulo)}</b><span class="mono">${esc(sub)}</span></a></li>`;
const expoHusky=sub=>enlaceVisto("#/expo/husky",H.titulo,sub+" · "+cuando({inicio:H.inicioISO,fin:H.finISO}));
const eventosDe=a=>[...a.eventos].sort((x,y)=>vigente(y)-vigente(x)||y.inicio.localeCompare(x.inicio)).map(e=>enlaceVisto(e.url,e.titulo,[tr("En /mty"),e.lugar,cuando(e)].filter(Boolean).join(" · "),vigente(e)?"ahora":""));
const muralesDe=a=>a.murales.map(m=>enlaceVisto(m.url,tr("Mural en la calle"),m.donde,"mty"));
const episodiosDe=(a,n)=>a.episodios.slice(0,n).map(e=>enlaceVisto(e.url,e.titulo,tr("Podcast Resis77e · {e}",{e:e.etiqueta})));
const fuera=(url,texto,clase)=>`<a class="${clase||"pill"}" href="${esc(url)}" target="_blank" rel="noopener">${texto}</a>`;
const pideAlgo=(a,clase)=>a.encargo&&perfil(a.slug)?`<a class="${clase||"pill"}" href="${perfil(a.slug)}#encargo">${tr("Pide algo así")}</a>`:"";
const mural=a=>a.mural?fuera("https://cucoarts.com"+(I18N.en?"/en/murals":"/murales"),tr("Cotiza un mural")):"";

/* ---------- carruseles (imán horizontal, con la siguiente pieza asomada) ---------- */
const carrusel=(nombre,items,clase)=>`<div class="carrusel ${clase}"><div class="pista" tabindex="0" role="group" aria-label="${esc(nombre)}">${items.join("")}</div>
 ${items.length>1?`<button type="button" class="flecha ant" aria-label="${tr("Anterior")}">←</button><button type="button" class="flecha sig" aria-label="${tr("Siguiente")}">→</button><p class="paso mono mut" aria-hidden="true"></p>`:""}</div>`;
function activaCarruseles(){
  main.querySelectorAll(".carrusel").forEach(c=>{
    const p=c.firstElementChild, ant=c.querySelector(".ant"), sig=c.querySelector(".sig"), paso=c.querySelector(".paso");
    if(!ant)return;
    const n=p.children.length, ancho=()=>p.children[1].offsetLeft-p.children[0].offsetLeft;
    const actual=()=>p.scrollLeft>=p.scrollWidth-p.clientWidth-4?n-1:Math.round(p.scrollLeft/ancho());
    const pinta=()=>{
      const cabe=p.scrollWidth<=p.clientWidth+4;
      ant.hidden=cabe||p.scrollLeft<4; sig.hidden=cabe||p.scrollLeft>=p.scrollWidth-p.clientWidth-4;
      paso.textContent=cabe?"":(actual()+1)+" / "+n;
      c.parentElement.querySelectorAll(".minis button").forEach((b,i)=>b.setAttribute("aria-pressed",i===actual()));
    };
    const ve=d=>p.scrollBy({left:d*ancho(),behavior:quieto()?"auto":"smooth"});
    ant.onclick=()=>ve(-1); sig.onclick=()=>ve(1);
    /* teclado: las flechas avanzan una pieza completa */
    p.addEventListener("keydown",e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d&&e.target===p){e.preventDefault();ve(d)}});
    p.onscroll=pinta;
    if(window.ResizeObserver)new ResizeObserver(pinta).observe(p);
    pinta();
  });
}
const tira=(nombre,l)=>carrusel(nombre,l.map(o=>"<div"+tarjeta(o,9).slice(3,-5).replace(TAM_REJILLA,"(min-width:700px) 340px, 62vw")+"</div>"),"tira");
/* recorrido obra por obra: una pieza grande a la vez */
const recorrido=(nombre,l)=>carrusel(nombre,l.map((o,i)=>`<article class="pieza"><a class="lienzo" href="#/obra/${esc(o.h)}"><img ${i?'loading="lazy"':""} ${fuentes(o.imgs[0].u,[600,800,1000],"(min-width:760px) 720px, 86vw",1,o.imgs[0].w/o.imgs[0].h)} alt="${esc(altDe(o))}"></a>
  <h3>${esc(o.t)}</h3><p>${esc(autorDe(o))} · <span class="${o.disp?"mono":"casa"}">${o.disp?mxn(o.precio):agotada(o)}</span></p>
  <p class="mono mut">${esc([dato(o.tecnica),dato(o.medidas)].filter(Boolean).join(" · "))}</p>
  <div class="acciones centro"><a class="pill" href="#/obra/${esc(o.h)}">${tr("Ver la obra")}</a><button type="button" class="pill" data-cedula="${esc(o.h)}">${tr("Cédula QR")}</button></div></article>`),"recorrido");

/* ---------- cédula de sala con QR ---------- */
const dlg=document.getElementById("cedula");
/* qr.js solo hace falta al abrir una cédula: se pide hasta ese momento */
function cedula(o){
  if(!window.qrcode){const s=document.createElement("script");s.src="/tienda/qr.js";s.onload=()=>cedula(o);s.onerror=()=>s.remove();document.body.append(s);return}
  /* hoy el QR abre la ficha real en la tienda actual; con la tienda propia abrirá la ficha nueva */
  const q=qrcode(0,"M");q.addData(o.url.includes("#")?o.url.replace("#","?ref=qr-sala#"):o.url+"?ref=qr-sala");q.make();
  dlg.innerHTML=`<p class="mono mut">${tr("Vista previa · cédula de sala")}</p><div class="papel"><h2>${esc(o.t)}</h2><p><b>${esc(autorDe(o))}</b></p>
   <p class="mono">${[dato(o.tecnica),dato(o.medidas),o.disp?mxn(o.precio):null].filter(Boolean).map(esc).join("<br>")}</p>
   ${q.createSvgTag({cellSize:4,margin:8,scalable:true})}<p class="mono">${tr("Escanea para ver la obra")}<br>CUCO ARTS</p></div>
   <p class="mono mut">${tr("El código abre la ficha en {s}",{s:o.url.includes("#")?"cucoarts.com/tienda":"store.cucoarts.com"})}</p><form method="dialog"><button class="pill">${tr("Cerrar")}</button></form>`;
  dlg.showModal();
}
/* cada obra tiene su página con vista previa (/tienda/obra/…): es la que se comparte y la canónica mientras se ve la ficha */
const paginaObra=h=>"https://cucoarts.com"+(I18N.en?"/en":"")+"/tienda/obra/"+encodeURIComponent(h)+".html";
const canonica=document.querySelector("link[rel=canonical]"), canonicaBase=canonica?.href;
function marcaCanonica(){const [,v,id=""]=location.hash.split("/"),h=decodeURIComponent(id);if(canonica&&(!v||location.hash.startsWith("#/")))canonica.href=v==="obra"&&porId.has(h)?paginaObra(h):canonicaBase}
addEventListener("hashchange",marcaCanonica);marcaCanonica();
main.addEventListener("click",async ev=>{const b=ev.target.closest("[data-compartir]");if(!b)return;
  const o=porId.get(b.dataset.compartir),url=paginaObra(o.h);
  try{if(navigator.share){await navigator.share({title:o.t+" · CUCO ARTS",url});return}}catch(e){if(e&&e.name==="AbortError")return}
  try{await navigator.clipboard.writeText(url);b.textContent=tr("Enlace copiado");setTimeout(()=>b.textContent=tr("Compartir"),2000)}catch(e){prompt(tr("Copia este enlace"),url)}});
main.addEventListener("click",ev=>{const b=ev.target.closest("[data-cedula]");if(b)cedula(porId.get(b.dataset.cedula))});

/* ---------- 2. ficha ---------- */
/* Obra fuera de México (o.ubic): sin pago en línea, se pide cotización por correo. Texto por aprobar. */
const notaFuera=o=>tr("Esta obra se encuentra en {u}. Su envío tiene un costo y un tiempo distintos; lo cotizamos contigo antes de cobrar.",{u:dato(o.ubic)});
const cotiza=(o,id)=>`<a class="comprar" ${id?'id="bComprar" ':""}href="${esc("mailto:hello@cucoarts.com?subject="+encodeURIComponent(tr("Cotizar envío: {t} · {a}",{t:o.t,a:autorDe(o)}))+"&body="+encodeURIComponent(tr("Hola, quiero cotizar el envío de «{t}», de {a} ({p}).\n\nCiudad y país de entrega:\nCódigo postal:\n\nMi nombre:\n",{t:o.t,a:autorDe(o),p:mxn(o.precio)})))}">${tr("Cotizar envío")}</a>`;
function escala(o){
  const {w,h,redonda}=o.dims, P=170, chica=Math.max(w,h)<=35;
  const alto=Math.max(P,h+20)+16, piso=alto-8, xp=10, ox=xp+50+30;
  const ancho=ox+w+(chica?34:0)+14;
  /* centro a 150 cm del piso (altura usual de colgado), sin salirse del lienzo ni tocar el piso */
  const oy=Math.max(4,Math.min(piso-h-4,piso-150-h/2));
  const persona=`<g fill="currentColor" opacity=".35" transform="translate(${xp} ${piso-P})"><circle cx="25" cy="13" r="12"/><path d="M11 29h28q8 0 9 10l2 54q0 5-4 5t-5-5l-3-38v55l-2 55q0 5-5 5t-5-5l-1-56h-1l-1 56q0 5-5 5t-5-5l-2-55V55L8 93q-1 5-5 5t-3-5l2-54q1-10 9-10z"/></g>`;
  const obra=redonda?`<circle cx="${ox+w/2}" cy="${oy+h/2}" r="${w/2}" fill="var(--tienda)"/>`:`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="var(--tienda)"/>`;
  const hoja=chica?`<rect x="${ox+w+8}" y="${oy+h-27.9}" width="21.6" height="27.9" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2"/>`:"";
  return `<figure class="escala"><svg viewBox="0 0 ${ancho} ${alto}" role="img" aria-label="${esc(tr("La obra, de {m}, dibujada a escala junto a una persona de 1.70 metros",{m:dato(o.medidas)}))}">${persona}${obra}${hoja}<line x1="0" x2="${ancho}" y1="${piso}" y2="${piso}" stroke="currentColor" stroke-width="1" opacity=".5"/></svg><figcaption class="mono mut">${esc(tr("{m} junto a una persona de 1.70 m",{m:dato(o.medidas)}))}${chica?tr(" y una hoja carta (línea punteada)"):""}${o.dims.dudosa?tr(". La orientación puede ser vertical u horizontal: ve la foto"):""}</figcaption></figure>`;
}
function ficha(h){
  const o=porId.get(h);if(!o)return noEsta();
  const a=A[o.a];
  const tec=(o.tecnica||"").split(" · "), anio=tec.length>1&&/^(19|20)\d\d$/.test(tec[tec.length-1])?tec.pop():null;
  const marco={incluido:"Incluido",opcional:"Opcional","no incluido":"No incluido"}[o.marco];
  const marcoTx=marco&&tr(marco);
  const datos=[["Pieza",tipoPieza(o)],[o.tallas?"Material":"Técnica",dato(tec.join(" · "))],["Medidas",dato(o.medidas)],["Año",anio],["Marco",marcoTx],["Hecha en",o.hecho],["Certificado",o.cert?.id],[o.tallas?"Diseño":"En colaboración con",o.colab]].filter(d=>d[1]).map(([k,v])=>[tr(k),v]);
  const deLaPieza=[
    ...(o.husky?[expoHusky(tr("Esta pieza se expuso en {s}",{s:H.sede}))]:[]),
    ...(o.cert?[enlaceVisto(o.cert.url,tr("Registro de autenticidad {id}",{id:o.cert.id}),[dato(o.cert.sello),tr("Certificado digital CUCO ARTS")].filter(Boolean).join(" · "),"cert")]:[])];
  const deQuien=[...eventosDe(a),...(!o.husky&&H.artistas.includes(o.a)?[expoHusky(tr("Expuso en {s}",{s:H.sede}))]:[]),...muralesDe(a),...episodiosDe(a,2)];
  const otras=O.filter(x=>x.a===o.a&&x.h!==o.h&&x.disp).slice(0,8);
  const boton=o.disp&&o.ubic?`<p class="nota">${esc(notaFuera(o))}</p>${cotiza(o,true)}<p class="nota mono mut">${tr("Se abre tu correo. Si no abre, escríbenos a hello@cucoarts.com")}</p>`
    :o.disp?(C.activo?C.botones(o):`<a class="comprar" id="bComprar" href="${esc(o.url)}">${tr("Comprar")}</a><p class="nota mono mut">${tr("La compra se completa en store.cucoarts.com")}</p>`)
    :C.miPago(o.h)?`<div class="vendido"><a class="comprar" href="#/carrito">${tr("Apartada para ti: terminar el pago")}</a></div>`
    :o.apartada?`<div class="vendido"><p class="mono mut">${tr("Alguien la está pagando. Si no se completa, vuelve a estar disponible.")}</p><a class="comprar apagado" href="${esc(hrefArtista(o.a))}">${tr("Ver más de {a}",{a:esc(a.nombre)})}</a></div>`
    :`<div class="vendido">${pideAlgo(a,"comprar")}<a class="comprar apagado" href="${esc(hrefArtista(o.a))}">${tr("Ver más de {a}",{a:esc(a.nombre)})}</a></div>`;
  const fotos=o.imgs.map((i,n)=>`<div class="foto"><img ${n?'loading="lazy"':'fetchpriority="high"'} ${fuentes(i.u,[600,800,1200],"(min-width:760px) 660px, 100vw",1,i.w/i.h)} alt="${esc(altDe(o))}. ${tr("Foto {n}",{n:n+1})}" tabindex="0"></div>`);
  main.innerHTML=`<div class="migas mono"><a href="#/">${tr("← Todas las obras")}</a></div>
  <article class="ficha">
   <div class="galeria">${carrusel(tr("Fotos de la obra"),fotos,"visor")}
   ${o.imgs.length>1?`<div class="minis" role="group" aria-label="${tr("Elegir foto")}">${o.imgs.map((i,n)=>`<button type="button" data-n="${n}" aria-pressed="${!n}" aria-label="${tr("Foto {n} de {m}",{n:n+1,m:o.imgs.length})}"><img src="${esc(img(i.u,160))}" alt="" loading="lazy"></button>`).join("")}</div>`:""}</div>
   <div class="info">
    <div><h1>${esc(o.t)}</h1><p class="por">${tr("de ")}<a href="${esc(hrefArtista(o.a))}">${esc(autorDe(o))}</a></p></div>
    <p class="${o.disp?"precio":"casa grande"}">${o.disp?mxn(o.precio):agotada(o)}${o.disp&&!o.tallas&&o.stock>1?`<small>${tr("{n} disponibles",{n:o.stock})}</small>`:""}</p>
    <dl class="bondades">${datos.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${o.sobrePedido&&o.disp?`<p class="sobre grande">${sobrePedido()}</p>`:""}
    ${o.tallas?tallas(o):""}
    ${boton}
    <div class="plegables">
     <details><summary>${tr("Envío y entrega")}</summary>${o.ubic?`<p>${esc(notaFuera(o))}</p>`:`<ul>
      ${o.tallas?`${o.sobrePedido?`<li><b>${sobrePedido()}</b></li>`:""}<li>${tr("Playera a domicilio en el área de Monterrey, incluidos Juárez, García y Santiago: $50 MXN.")}</li>
      <li>${tr("Envío nacional de playeras: $100 MXN.")}</li>
      <li>${tr("El envío de playeras se cobra una vez por pedido; si tu carrito lleva también obra, aplica la tarifa de la obra.")}</li>`:`<li>${tr("A domicilio en Monterrey, San Pedro, San Nicolás, Guadalupe, Apodaca, Escobedo y Santa Catarina: $200 MXN. De 2 a 10 días hábiles.")}</li>
      <li>${tr("A domicilio en Juárez, García y Santiago: $350 MXN.")}</li>
      <li>${tr("Envío nacional: $250 MXN económico para obra en papel sin marco; $650 MXN por DHL para lienzo o enmarcada. De 2 a 10 días hábiles.")}</li>`}
      <li>${tr("Recoger con el artista, en el área metropolitana de Monterrey: gratis.")}</li>
      <li>${tr("Punto de entrega acordado en el área metropolitana: $50 MXN.")}</li>
      <li>${o.sobrePedido?tr("Estados Unidos, Unión Europea y Japón: tarifa base de $1,000 MXN (total y plazo por correo). Impuestos de importación a cargo de quien compra."):tr("Estados Unidos, Unión Europea y Japón: tarifa base de $1,000 MXN (total por correo). De 5 a 30 días naturales. Impuestos de importación a cargo de quien compra.")}</li>
      ${o.enrollada?`<li>${tr("Para envíos internacionales, la tela puede viajar sin bastidor, enrollada en un tubo.")}</li>`:""}
     </ul><p>${tr("Las obras ubicadas fuera de México (hoy en París) tienen otro costo y tiempo de envío: se cotizan antes de cobrar.")}</p>`}<p><a href="envios.html" target="_blank" rel="noopener">${tr("Política de envíos")}</a></p></details>
     <details><summary>${tr("Devoluciones")}</summary><p>${tr("Tienes 30 días desde que recibes la obra para pedir una devolución; el envío de regreso corre por tu cuenta. Si llega dañada, avisa dentro de las 48 horas.")}</p><p><a href="devoluciones.html" target="_blank" rel="noopener">${tr("Condiciones completas")}</a></p></details>
     ${marco&&o.marco!=="incluido"&&!o.ubic?`<details><summary>${tr("Enmarcado")}</summary><p>${tr("Puedes pedirlo en tu carrito. Te enviamos el precio para que lo confirmes; no se cobra al pagar la obra, sino por transferencia o liga de pago.")}</p></details>`:""}
    </div>
   </div>
  </article>
  ${o.dims?`<section class="parada"><h2>${tr("Tamaño real")}</h2>${escala(o)}</section>`:""}
  <section class="parada"><h2>${tr("Quién la hizo")}</h2>
   <div class="persona">${a.retrato?`<img src="${esc(a.retrato)}" alt="${esc(a.retratoAlt)}" loading="lazy">`:""}<div><h3>${esc(a.nombre)}</h3><p class="mono mut">${esc(a.ubicacion||"")}</p><a class="liga-a" href="${esc(hrefArtista(o.a))}">${tr("Entrar a su sala")}</a></div></div>
   <p class="intro">${esc(a.intro)}</p>
   ${otras.length?tira(tr("Más obra de {a}",{a:a.nombre}),otras):""}
  </section>
  <section class="${deLaPieza.length+Math.min(deQuien.length,4)>2?"parada":"parada corta"}"><h2>${tr("Sigue la pista")}</h2><div class="pistas">
   ${deLaPieza.length?`<div><h3>${tr("Esta pieza")}</h3><ul class="visto">${deLaPieza.join("")}</ul></div>`:""}
   ${deQuien.length?`<div><h3>${tr("Dónde ver a {a}",{a:esc(a.nombre)})}</h3><ul class="visto">${deQuien.slice(0,4).join("")}</ul></div>`:""}
   </div>
   <div class="acciones centro"><button type="button" class="pill" data-compartir="${esc(o.h)}">${tr("Compartir")}</button>${o.tallas?"":o.disp?`<button type="button" class="pill" data-cedula="${esc(o.h)}">${tr("Cédula de sala con QR")}</button>`:pideAlgo(a)}${mural(a)}</div>
  </section>
  ${o.disp?`<div class="compra-fija" id="fija"><b>${mxn(o.precio)}</b>${o.ubic?cotiza(o):C.activo?C.botonFijo(o):`<a class="comprar" href="${esc(o.url)}">${tr("Comprar")}</a>`}</div>`:""}`;
  document.body.classList.toggle("con-compra",o.disp);
  main.querySelectorAll(".minis button").forEach(b=>b.onclick=()=>{
    const p=main.querySelector(".visor .pista");
    p.scrollTo({left:p.children[+b.dataset.n].offsetLeft-p.children[0].offsetLeft,behavior:quieto()?"auto":"smooth"});
  });
  /* la barra fija del celular se quita cuando el botón principal ya está a la vista */
  const fija=document.getElementById("fija");
  if(fija&&window.IntersectionObserver){obs=new IntersectionObserver(([e])=>fija.classList.toggle("oculta",e.isIntersecting));obs.observe(document.getElementById("bComprar"))}
  return o.t+" · "+autorDe(o);
}

/* ---------- 3. artistas ---------- */
function sala(slug){
  const a=A[slug];if(!a)return noEsta();
  const suyas=O.filter(o=>o.a===slug).sort((x,y)=>y.disp-x.disp||y.fecha.localeCompare(x.fecha));
  const disp=suyas.filter(o=>o.disp).length;
  const ciudad=[...eventosDe(a),...(H.artistas.includes(slug)?[expoHusky(tr("Expuso en {s}",{s:H.sede}))]:[]),...muralesDe(a),...episodiosDe(a,9)];
  const paseo=suyas.filter(o=>o.disp&&o.imgs[0]).slice(0,6);
  const pide=a.encargo||a.mural;
  main.innerHTML=`<div class="migas mono"><a href="${I18N.en?"/en":""}/artistas">${tr("← Artistas")}</a></div>
  <div class="sala">${a.retrato?`<img class="retrato" src="${esc(a.retrato)}" alt="${esc(a.retratoAlt)}">`:""}
   <div><h1>${esc(a.nombre)}</h1><p class="mono mut">${esc([a.ubicacion,a.tagline].filter(Boolean).join(" · "))}</p>
   <p class="texto">${esc(a.intro)}</p>
   <div class="acciones">${a.ig?fuera("https://www.instagram.com/"+a.ig+"/","@"+esc(a.ig)):""}</div></div></div>
  ${paseo.length>1?`<section class="parada"><h2>${tr("Recorre su sala")}</h2>${recorrido(tr("Obra de {a}, una por una",{a:a.nombre}),paseo)}</section>`:""}
  <section class="parada libre"><h2>${tr(disp===1?"Toda su obra · {n} disponible":"Toda su obra · {n} disponibles",{n:disp})}</h2>${rejilla(suyas)}</section>
  ${ciudad.length||pide?`<section class="${ciudad.length>2?"parada":"parada corta"}"><h2>${tr("{a} en la ciudad",{a:esc(a.nombre)})}</h2>${ciudad.length?`<ul class="visto expos">${ciudad.join("")}</ul>`:""}<div class="acciones centro">${pideAlgo(a)}${mural(a)}</div></section>`:""}`;
  return a.nombre;
}

/* ---------- 4. exposiciones ---------- */
/* fechas de la exposición: en inglés salen de la fecha ISO */
const dia=(texto,iso)=>I18N.en?fecha(iso):texto;
function expos(){
  main.innerHTML=`<div class="cabeza"><h1>${tr("Exposiciones")}</h1><p class="mono mut">${tr("La obra, con el lugar donde se vivió")}</p></div>
  <div class="expos">
   <a class="tarjeta" style="text-decoration:none;display:block" href="#/expo/husky"><span class="sello">${tr(H.estado)}</span><h2>${esc(H.titulo)}</h2><p>${esc(tr("{s} · {i} al {f}",{s:H.sede,i:dia(H.inicio,H.inicioISO),f:dia(H.fin,H.finISO)}))}</p><span class="pill">${tr("Entrar a la sala")}</span></a>
   <div class="tarjeta"><span class="sello prop">${tr("Propuesta")}</span><h2>${tr("¿Tienes un espacio, un evento o una colección de un artista?")}</h2><p>${tr("Damos de alta la exposición completa: sede, fechas, artistas y obra a la venta en una sola sala, enlazada con la agenda /mty.")}</p><a class="pill" href="mailto:hello@cucoarts.com?subject=${encodeURIComponent(tr("Quiero dar de alta una exposición"))}">${tr("Escríbenos")}</a></div>
  </div>`;
  return tr("Exposiciones");
}
function expo(){
  const obras=H.obras.map(h=>porId.get(h)).filter(Boolean);
  const arts=H.artistas.filter(s=>A[s]);
  const paso=cuando({inicio:H.inicioISO,fin:H.finISO});
  main.innerHTML=`<div class="migas mono"><a href="#/exposiciones">${tr("← Exposiciones")}</a></div>
  <div class="expo-cab"><span class="sello">${tr("Exposición "+H.estado.toLowerCase())}</span><h1>${esc(H.titulo)}</h1><p>${esc(H.texto)}</p></div>
  <dl class="datos-expo"><div><dt>${tr("Sede")}</dt><dd>${esc(H.sede)}<br><span class="mut">${esc(H.direccion)}</span></dd></div><div><dt>${tr("Fechas")}</dt><dd>${esc(dia(H.inicio,H.inicioISO))}<br>${esc(tr("al {f}",{f:dia(H.fin,H.finISO)}))}</dd></div><div><dt>${tr("Entrada")}</dt><dd>${esc(tr("{e} durante la exposición",{e:H.entrada}))}</dd></div><div><dt>${tr("Zona cultural")}</dt><dd>${esc(H.zona)}</dd></div></dl>
  <div class="barra">${fuera(H.mty,tr("Ver en la agenda /mty"),"pill btn-mty")}${fuera(I18N.en?H.pagina.replace("/husky","/en/husky"):H.pagina,tr("El recorrido completo"))}</div>
  <section class="parada"><h2>${tr("Obra por obra")}</h2>${recorrido(tr("Obra expuesta que está en la tienda"),obras)}<p class="credito mono mut">${tr("Algunas piezas de la exposición no están en la tienda en línea.")}</p></section>
  <section class="parada"><h2>${tr("En las paredes")}</h2>${carrusel(tr("Fotos de la exposición en {s}",{s:H.sede}),H.fotos.map((f,i)=>`<div class="muro"><img src="${esc(f)}" alt="${esc(tr("Obra expuesta dentro de {s}, foto {n}",{s:H.sede,n:i+1}))}" loading="lazy"></div>`),"paredes")}<p class="credito mono mut">${esc(H.credito)}</p></section>
  <section class="parada"><h2>${tr("Quiénes expusieron")}</h2><ul class="chips">${arts.map(s=>`<li><a class="pill" href="${esc(hrefArtista(s))}">${esc(A[s].nombre)}</a></li>`).join("")}</ul>
   <div class="plegables expos"><details><summary>${tr("Más que una exposición")}</summary><ul>${H.dinamicas.map(d=>`<li>${esc(d)}</li>`).join("")}</ul></details></div>
   <div class="vuelta"><p class="mono mut">${esc(paso)}</p>${fuera(H.mty,tr("← Volver al evento en /mty"),"pill btn-mty")}</div></section>`;
  return H.titulo;
}
function noEsta(){main.innerHTML=`<div class="cabeza"><h1>${tr("No encontramos esa página")}</h1><p><a class="pill" href="#/">${tr("Ver las obras")}</a></p></div>`;return tr("No encontrada")}

/* ---------- rutas ---------- */
let obs=null, antes=null;
function ruta(){
  if(location.hash&&!location.hash.startsWith("#/"))return; /* ancla interna (saltar al contenido) */
  const [,v="",id=""]=location.hash.split("/");
  /* las salas de artista viven en /artistas: los enlaces compartidos siguen llegando */
  if(v==="artistas"||(v==="artista"&&perfil(id)))return location.replace((v==="artistas"?(I18N.en?"/en":"")+"/artistas":perfil(id))+location.search);
  if(obs){obs.disconnect();obs=null}
  if(dlg.open)dlg.close();
  window.Seguimiento?.detiene();
  if(C.activo){C.cancela();C.alCambiar(v).then(recarga=>{if(recarga)ruta()})}
  /* imán solo en las vistas pensadas en pantallas: ficha, sala de artista y exposición */
  const iman=v==="obra"||v==="artista"||v==="expo";
  raiz.classList.remove("iman");
  if(antes==="")F.y=scrollY;
  document.body.classList.remove("con-compra");
  const titulo=v==="obra"?ficha(decodeURIComponent(id)):v==="artista"?sala(id):v==="exposiciones"?expos():v==="expo"&&id==="husky"?expo():v===""?catalogo():v==="playeras"?playeras():v==="archivo"?archivo():v==="pedido"&&window.TIENDA_API?(window.Seguimiento.vista(main,id),tr("Tu obra en camino")):v==="carrito"&&C.activo?(C.vista(main),tr("Tu carrito")):v==="comprar"&&C.activo?(C.comprar(main),tr("Finalizar compra")):v==="cuenta"&&C.activo?(C.cuenta(main),tr("Mi cuenta")):v==="entrar"&&C.activo?(id&&C.entrar(main,id),tr("Entrando")):v==="gracias"&&C.activo?(C.gracias(main),tr("Tu pedido")):noEsta();
  document.title=titulo+" · "+tr("Tienda CUCO ARTS");
  const sec=v==="playeras"||v==="obra"&&porId.get(decodeURIComponent(id))?.tallas?"playeras":v===""||v==="obra"||v==="archivo"||v==="pedido"?"obras":v.startsWith("artista")?"artistas":["carrito","comprar","gracias"].includes(v)&&C.activo?"carrito":(v==="cuenta"||v==="entrar")&&C.activo?"cuenta":"expos";
  document.querySelectorAll("[data-nav]").forEach(n=>n.toggleAttribute("aria-current",false));
  document.querySelector(`[data-nav=${sec}]`).setAttribute("aria-current","page");
  scrollTo(0,v===""&&antes!==null?F.y:0);
  raiz.classList.toggle("iman",iman);
  activaCarruseles();
  if(antes!==null)main.focus({preventScroll:true});
  antes=v;
}
history.scrollRestoration="manual";
/* Las vistas sin botones de compra se pintan sin esperar a /estado; al llegar la respuesta solo se repintan si algo cambió.
   Ficha, carrito, cuenta, pedido y el regreso del cobrador siguen esperando al servidor. */
let listo=!window.TIENDA_API;
const vista=()=>location.hash.split("/")[1]||"";
const sinEspera=()=>["","playeras","archivo","artistas","artista","exposiciones","expo"].includes(vista())&&!/[?&](cancelado|session_id)\b/.test(location.search);
const disponibilidad=()=>O.map(o=>+o.disp+""+ +!!o.apartada).join("");
addEventListener("hashchange",()=>{if(listo||sinEspera())ruta()});
const pintada=sinEspera()?disponibilidad():null;
if(listo||pintada!==null)ruta();
if(!listo)C.iniciar(O).then(()=>{
  listo=true;
  if(!sinEspera())return ruta();
  if(!C.activo)return;
  if(pintada===disponibilidad())return void C.alCambiar(vista());
  const y=scrollY;antes=null;ruta();scrollTo(0,y); /* antes=null: repintar no mueve el foco */
});
})();

/* Perfil de artista CUCO ARTS: una sola página por artista (retrato, zona, obra con precio vivo y lo demás plegado).
   Textos: datos/<artista>.json (inglés en datos/en/). Precio, disponibilidad, certificado y agenda: la tienda propia (viva.js),
   con datos/<artista>-obras.json y datos/donde-verlo.json de respaldo. Idioma: i18n.js. */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const tx=PI.tr, dato=PI.dato;
const money=n=>window.CUCO_MONEDA?CUCO_MONEDA.fmtCorto(n):"$"+Number(n).toLocaleString("es-MX");
const slug=((location.pathname.match(/^(?:\/en)?\/artistas\/([a-z0-9-]+)/i)||[])[1]||"").toLowerCase();
const cdn=(u,w)=>CUCO_VIVA.foto(String(u||"").replace(/^https:\/\/cucoarts\.com(?=\/fotos\/)/,""),w);
const ya=o=>o.existencia>0&&!o.apartada;
/* solo se etiqueta la excepción */
const sello=o=>o.apartada?tx("Apartada"):!(o.existencia>0)?tx("Vendida"):o.sobrePedido?tx("Sobre pedido"):"";
/* certificados cuya obra ya no está en la tienda (los demás vienen en el catálogo, campo cert) */
const CERT_FUERA={"tankez77":["CA-2026-005"]};
let A,O,CAT=null,DV=null,RS=null,CERTS=[];

async function boot(){
 const json=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(r.status);return r.json()};
 const texto=f=>PI.en?json(PI.datos+f).catch(()=>json("/artistas/datos/"+f)):json(PI.datos+f);
 const cat=CUCO_VIVA.conLimite(2500,CUCO_VIVA.catalogo()).catch(()=>null);
 const disp=CUCO_VIVA.estado().catch(()=>null);
 try{
  A=await texto(slug+".json");
  try{const Z=await texto("zonas.json");A.zonas=((Z.artistas||{})[slug]||[]).map(x=>({...x,...Z.zonas[x.z]}))}catch(e){A.zonas=[]}
  let respaldo=[];
  try{respaldo=(await json("/artistas/datos/"+slug+"-obras.json")).obras.filter(o=>o.estado==="active")}catch(e){}
  CAT=await cat;
  O=CAT?CUCO_VIVA.obrasDe(CAT,slug,respaldo):respaldo;
  if(!CAT&&!respaldo.length)throw new Error("sin obras");
  try{DV=((await json("/artistas/datos/donde-verlo.json")).artistas||{})[slug]||null}catch(e){}
  if(A.resis77e){try{RS=await texto("resis77e.json")}catch(e){}}
  CERTS=(await Promise.all((CERT_FUERA[slug]||[]).map(id=>json("/certificado/datos/"+id+".json").catch(()=>null)))).filter(Boolean)
   .map(c=>({titulo:c.titulo,id:c.id}));
 }catch(e){$("#app").innerHTML=`<p>${tx("No encontramos este perfil.")}</p>`;return}
 const d=await CUCO_VIVA.conLimite(800,disp).catch(()=>null);
 if(d)CUCO_VIVA.aplica(O,d);
 document.title=tx("{n} · Artista · CUCO ARTS",{n:A.nombre});
 const antes=history.state&&history.state.perfil;
 if(antes)ver=antes.ver;
 render();
 if(antes){const ev=$("#eventos");if(ev)ev.open=false;antes.abiertas.forEach(id=>{const d=document.getElementById(id);if(d)d.open=true});fija(()=>scrollTo({top:antes.y,behavior:"instant"}))}
 else abreHash();
 /* si lo apartado o vendido llega tarde, solo cambia la rejilla */
 if(!d)disp.then(d=>{if(!d)return;const antes=JSON.stringify(O.map(o=>[o.existencia,o.apartada]));CUCO_VIVA.aplica(O,d);if(antes!==JSON.stringify(O.map(o=>[o.existencia,o.apartada])))pintaGrid()});
}

/* precios de «como referencia» y de las preguntas: las de hoy en la tienda */
function alDia(){
 if(!O.length)return;
 const l=O.filter(o=>o.existencia>0),p=(l.length?l:O).map(o=>o.precio),min=Math.min(...p),max=Math.max(...p);
 const m=n=>"$"+n.toLocaleString("en-US");
 const desde=s=>typeof s==="string"?s.replace(/\b(desde|Desde|from|From) \$[\d,]+/,(x,w)=>w+" "+m(min)):s;
 const rango=s=>typeof s==="string"?s.replace(/\b(de|from) \$[\d,]+ (a|to) \$[\d,]+/,(x,a,b)=>a+" "+m(min)+" "+b+" "+m(max)):s;
 if(A.encargo)A.encargo.nota_precio=rango(A.encargo.nota_precio);
 (A.faq||[]).forEach(f=>{if(!/tienda|store/i.test(f.r))return;
  f.r=desde(f.r).replace(/\b(hasta|up to) \$[\d,]+/,(x,w)=>w+" "+m(max)).replace(/\b(tiene|has) \d+(?= (obras|pinturas|works|paintings))/,(x,w)=>w+" "+O.length)});
}

/* ---------- piezas de las secciones ---------- */
const MES=(PI.en?"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec":"ene feb mar abr may jun jul ago sep oct nov dic").split(" ");
const fecha=d=>{const p=String(d).split("-");return (p[2]?+p[2]+" ":"")+MES[+p[1]-1]+" "+p[0]};
const HOY=new Date().toLocaleDateString("sv-SE");
const fold=(id,titulo,cuerpo)=>cuerpo?`<details id="${id}"><summary><h2>${esc(titulo)}</h2></summary><div class="in">${cuerpo}</div></details>`:"";
const p=t=>t?`<p>${esc(t)}</p>`:"";
const h3=(...t)=>`<h3>${esc(t.filter(Boolean).join(" · "))}</h3>`;
const ext=(url,texto)=>`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(texto)}</a>`;
const src=x=>x.fuente?`<p class="src">${x.url?tx("Fuente:")+" "+ext(x.url,x.fuente):esc(x.fuente)}</p>`:"";
const fig=(img,pie,alt,href)=>{const i=`<img src="${esc(img)}" alt="${esc(alt||pie||"")}" loading="lazy">`;return `<figure>${href?`<a href="${esc(href)}">${i}</a>`:i}${pie?`<figcaption>${esc(pie)}</figcaption>`:""}</figure>`};
const fotos=l=>{l=l.filter(Boolean);return l.length?`<div class="fotos">${l.join("")}</div>`:""};
const cita=(t,f)=>t?`<blockquote>“${esc(t)}”${f?`<small>${esc(f)}</small>`:""}</blockquote>`:"";
const wa=t=>"https://wa.me/"+A.whatsapp+(t?"?text="+encodeURIComponent(t):"");
const video=v=>{const url=v.yt?"https://www.youtube.com/watch?v="+v.yt:v.url;return url?`<li>${ext(url,v.titulo||v.t)}${v.texto?p(v.texto):""}<small class="src">${esc([v.anio,v.dur,v.fuente].filter(Boolean).join(" · "))}</small></li>`:""};
const lista=l=>{l=l.filter(Boolean);return l.length?`<ul class="lista">${l.join("")}</ul>`:""};

function historia(){
 const R=A.reconocimiento;
 const ejemplo=e=>{const o=e.obra&&O.find(x=>x.id===e.obra);
  if(o)return fig(e.img,e.pie,e.pie,PI.obra(o.id));
  if(!e.completa)return "";
  return fig(e.img,e.pie,e.titulo||e.pie,e.completa).replace("</figure>",`<a class="src" href="${esc(wa(tx("Hola, me interesa la pieza en barro «{t}» de {n}. ¿Está disponible?",{t:e.titulo||tx("sin título"),n:A.nombre})))}" target="_blank" rel="noopener">${tx("Preguntar por esta pieza")}</a></figure>`)};
 return p(A.intro)
  +(A.pilares||[]).map(x=>`<p><b>${esc(x.t)}.</b> ${esc(x.d)}</p>`).join("")
  +(R?h3(R.titulo,R.anio)+p(R.otorga+". "+R.texto)+fotos([R.img&&fig(R.img,"",tx("Medalla de la Presea al Mérito Ciudadano, edición 2019")),R.img2&&fig(R.img2,"",tx("Eliezer Blanco con la medalla y la placa de reconocimiento"))])+src(R):"")
  +(A.historia_titulo&&(A.historia||[]).length?h3(A.historia_titulo):"")
  +(A.historia||[]).map(h=>h3(h.anio,h.titulo)+p(h.texto)+(h.img?`<img class="logo" src="${esc(h.img)}" alt="${esc(h.img_alt||"")}" loading="lazy">`:"")+cita(h.cita)+src(h)).join("")
  +fotos([A.taller&&fig(A.taller,A.taller_pie,A.taller_alt),A.taller_extra&&fig(A.taller_extra.img,A.taller_extra.pie),...(A.taller_fotos||[]).map(f=>fig(f.img,f.pie))])
  +((A.tecnicas||[]).length?h3(A.taller_titulo||tx("Técnicas"))+A.tecnicas.map(t=>`<p><b>${esc(t.t)}.</b> ${esc(t.d)}</p>`+fotos((t.ejemplos||[]).map(ejemplo))).join(""):"");
}
/* clases (quien da clases) o el otro espacio del artista (estudio, artesanías) */
function espacio(){
 const t=A.taller_info;if(!t)return "";
 return `<p><b>${esc(t.nombre)}</b></p>`+p(t.texto)+`<p class="src">${esc(t.dir)}${t.tel?" · "+tx("Tel.")+" "+esc(t.tel):""}${t.rating?"<br>"+esc(t.rating):""}</p>`+src({fuente:t.fuente})
  +`<p>${ext(t.maps,(t.maps_label||tx("Cómo llegar ↗")).replace(/ ↗$/,""))}</p><p>${ext(wa(t.wa_texto),t.cta||tx("Preguntar por WhatsApp"))}</p>`;
}
function encargo(){
 const E=A.encargo;if(!E)return "";
 return p(E.intro)+cita(E.cita,E.cita_fuente)+`<ol>${E.pasos.map(x=>`<li><b>${esc(x.t)}.</b> ${esc(x.d)}</li>`).join("")}</ol>
 <form class="form" id="form" novalidate>
   <h3>${tx("Cuéntanos tu idea")}</h3>
   <p class="n">${tx("CUCO ARTS recibe tu solicitud, te responde y te conecta con {n}.",{n:esc(A.nombre.split(" ")[0])})} ${esc(A.encargo.nota_precio)}</p>
   <div class="f"><label>${tx("¿Qué te imaginas?")}</label><div class="opts">${A.encargo.tipos.map((t,i)=>`<label><input type="radio" name="tipo" value="${esc(t)}" ${i===0?"checked":""}>${esc(t)}</label>`).join("")}</div></div>
   <div class="f"><label for="q_desc">${tx("Tu idea")}</label><textarea id="q_desc" placeholder="${tx("Para quién es, dónde va, qué quieres que cuente…")}"></textarea></div>
   <div class="two"><div class="f"><label for="q_med">${tx("Medida aproximada")}</label><input id="q_med" placeholder="${tx("Ej. 80 × 100 cm")}"></div>
    <div class="f"><label for="q_fecha">${tx("¿Para cuándo?")}</label><input id="q_fecha" placeholder="${tx("Ej. diciembre")}"></div></div>
   <div class="f"><label for="q_pres">${tx("Presupuesto aproximado")}</label><select id="q_pres"><option value="">${tx("Prefiero que me recomienden")}</option>${["Menos de $10,000","$10,000 – $25,000","$25,000 – $50,000","Más de $50,000"].map(x=>`<option>${tx(x)}</option>`).join("")}</select></div>
   <div class="two"><div class="f"><label for="q_nom">${tx("Tu nombre *")}</label><input id="q_nom" autocomplete="name"></div>
    <div class="f"><label for="q_tel">WhatsApp *</label><input id="q_tel" type="tel" autocomplete="tel" inputmode="tel"></div></div>
   <div class="hp" aria-hidden="true"><input id="q_web" tabindex="-1" autocomplete="off"></div>
   <p class="err" id="q_err" role="alert" hidden></p>
   <button type="submit">${tx("Enviar por WhatsApp")}</button>
  </form>`;
}
/* eventos de la agenda /mty (datos/donde-verlo.json): en curso, próximos y pasados; se ven 6 y «Ver más» */
const enCurso=e=>e.inicio<=HOY&&HOY<=(e.fin||e.inicio);
const eventosDe=()=>((DV&&DV.eventos)||[]).slice().sort((a,b)=>{
 const r=e=>enCurso(e)?0:e.inicio>HOY?1:2;
 return r(a)-r(b)||(r(a)===1?1:-1)*String(a.inicio).localeCompare(String(b.inicio))});
let verEv=false;
function eventos(){return eventosDe().length?'<ul class="evs" id="evs"></ul><button type="button" class="vermas" id="masEv" hidden></button>':""}
function pintaEventos(){
 const g=$("#evs");if(!g)return;
 const L=eventosDe(), total=L.length, n=verEv?total:tope(6,total);
 g.innerHTML=L.slice(0,n).map(e=>{
  const titulo=(PI.en&&e.titulo_en)||e.titulo, estado=enCurso(e)?tx("En curso"):e.inicio>HOY?tx("Próximo"):"";
  return `<li><a href="/mty/e/${esc(e.id)}.html?ref=perfil">${e.img?`<span class="cartel"><img src="${esc(e.img)}" alt="" width="400" height="500" loading="lazy"></span>`:""}
   <small>${estado?`<em>${esc(estado)}</em> `:""}${esc(fecha(e.inicio)+(e.fin&&e.fin!==e.inicio?" – "+fecha(e.fin):""))}</small>
   <span class="t">${esc(titulo)}</span>${e.lugar?`<small>${esc(e.lugar)}</small>`:""}</a></li>`}).join("");
 const b=$("#masEv");b.hidden=total<=tope(6,total);
 b.textContent=n<total?tx("Ver más ({n})",{n:total-n}):tx("Ver menos");
 b.onclick=()=>{verEv=!verEv;pintaEventos()};
}
/* murales, episodios y HUSKY (lo que mostraba la sala de la tienda) más los proyectos de la ficha */
function ciudad(){
 const T=(CAT&&CAT.artistas[slug])||{};
 const link=(url,titulo,sub)=>`<li><a href="${esc(url.replace(/^https:\/\/cucoarts\.com/,""))}">${esc(titulo)}</a><small class="src">${esc(sub)}</small></li>`;
 const mur=(T.murales&&T.murales.length?T.murales:(DV&&DV.murales)||[]);
 const husky=CAT&&CAT.husky&&CAT.husky.artistas.includes(slug);
 return (A.ciudad||[]).map(c=>h3(c.anio,c.titulo)+(c.img?`<img class="logo" src="${esc(c.img)}" alt="${esc(c.titulo)}" loading="lazy">`:"")+p(c.texto)+p(c.nota)+src(c)).join("")
  +lista([...mur.map(m=>link(m.url||"/mty/arte-urbano?ref=perfil",m.titulo||tx("Mural en la calle"),dato(m.donde||""))),
   husky?link(PI.en?"/en/husky":"/husky",tx("Expuso en HUSKY Coffee Shop, Santiago, N.L."),"HUSKY × CUCO ARTS"):"",
   ...(RS||A.mini?[]:(T.episodios||[]).map(e=>`<li>${ext(e.url,e.titulo)}<small class="src">${esc(tx("Podcast Resis77e · {e}",{e:e.etiqueta}))}</small></li>`))]);
}
function resis(){
 if(!RS||!A.resis77e)return "";
 const P=RS.podcast, host=A.resis77e.rol==="anfitrion", E=RS.episodios.find(x=>x.id===A.resis77e.episodio);
 if(!host&&!E)return "";
 const ep=x=>`<li>${ext("https://www.youtube.com/watch?v="+x.yt,x.titulo)}<small class="src">${esc([x.etiqueta,x.invitado,x.dur,fecha(x.fecha.slice(0,7))].join(" · "))}${host&&x.slug?` · <a href="${PI.perfil(x.slug)}#resis77e">${tx("Perfil")}</a>`:""}</small></li>`;
 const eps=host?RS.episodios.slice().sort((a,b)=>b.fecha.localeCompare(a.fecha)):[E];
 return p(host?tx("Aquí se graba Resis77e con CUCO ARTS: artistas de la calle y la gráfica, de Monterrey y de fuera."):tx("Pasó por el estudio de {n} a platicar. Aquí está el episodio completo.",{n:P.anfitrion_nombre}))
  +(host?fotos([fig(P.foto_estudio,tx("Se graba aquí"),tx("Pared de stickers del estudio de {n}, donde se graba Resis77e",{n:P.anfitrion_nombre}))]):p(E.desc))
  +lista(eps.map(ep))
  +(host?`<p>${ext("https://www.youtube.com/playlist?list="+P.playlist,tx("Ver todos los episodios"))}</p>`:`<p><a href="${PI.perfil(P.anfitrion)}#resis77e">${esc(tx("Con")+" "+P.anfitrion_nombre+" "+tx("y CUCO ARTS"))}</a></p>`)
  +`<p>${ext("https://www.instagram.com/"+P.ig+"/","@"+P.ig)}</p>`;
}
function trayectoria(){
 const T=A.trayectoria||{}, N={exposiciones:"Exposiciones",premios:"Premios y reconocimientos",proyectos:"Proyectos y comisiones",colecciones:"Colecciones",prensa:"Prensa y publicaciones"};
 return ((A.formacion||[]).length?h3(tx("Formación"))+A.formacion.map(f=>`<p><b>${esc(f.t)}</b><br>${esc(f.d)}</p>`).join(""):"")
  +Object.keys(N).map(k=>{const l=(T[k]||[]).filter(x=>!x.oculto);return l.length?h3(tx(N[k]))+l.map(x=>`<p><b>${esc(x.titulo)}${x.anio?" · "+esc(x.anio):""}</b><br>${esc([x.lugar||x.para||x.otorga||x.medio,x.detalle].filter(Boolean).join(" · "))}${x.enlace?" "+ext(x.enlace,tx("Ver")):""}</p>`).join(""):""}).join("")+p(T.nota);
}
function preguntas(){
 const n=[...O.filter(o=>o.cert).map(o=>({titulo:o.titulo,id:o.cert.id})),...CERTS].map(c=>`«${c.titulo}» (${c.id})`);
 return (A.faq||[]).map(f=>{
  const r=n.length&&/certificado de autenticidad|certificate of authenticity/i.test(f.p)
   ?`${tx("Las obras vendidas en la tienda se están registrando con un certificado digital con código QR.")} ${tx(n.length===1?"{a} ya cuenta con el suyo":"{a} ya cuentan con el suyo",{a:n.join(", ")})}; ${tx("las demás se irán sumando.")} ${tx("Cada obra es original y viene firmada por el artista.")}`:f.r;
  return h3(f.p)+p(r)}).join("");
}
function especiales(){
 const G=A.encargos_hechos, M=A.mama, R=A.reel, V=A.archivo;
 const obraM=M&&M.obra&&O.find(x=>x.id===M.obra);
 return (G?fold("encargos-hechos",G.titulo,p(G.intro)+G.items.map(o=>h3(o.t,o.anio)+fotos([fig(o.img,[o.tec,o.med,tx("Colección privada")].filter(Boolean).join(" · "),o.t)])+p(o.texto)).join("")+p(G.nota)+src({fuente:G.fuente})):"")
  +(M?fold("dolores",M.titulo,M.parrafos.map(p).join("")+cita(M.cita,M.cita_fuente)+src({fuente:M.fuente})+(obraM?fotos([fig(cdn(obraM.imgs[0],540),tx("Obra de Dolores Villareal")+" · "+tx("en la tienda"),"",PI.obra(obraM.id))]):"")+lista((M.videos||[]).map(video))):"")
  +(R?fold("reel",R.titulo,p(R.intro)+fotos([fig(R.img,tx("Reel")+" · "+R.fecha,R.img_alt,R.url)])+cita(R.cita,R.fuente)+`<p>${ext(R.url,tx("Ver el reel en Instagram"))}</p>`):"")
  +(V?fold("archivo",tx("Archivo · 2015–2018"),p(V.intro)+fotos(V.obras.map(o=>fig(o.img,[o.t,o.tec,o.med,o.anio].filter(Boolean).join(" · "),o.t)))+p(tx("Esta obra es de archivo y no está en la tienda. Si sigue disponible o quién la tiene hoy, se confirma con el artista."))+src({fuente:V.fuente})):"");
}

function render(){
 alDia();
 const clases=!!(A.directorio&&A.directorio.clases&&A.taller_info), galeria=!!(A.directorio&&A.directorio.galeria&&A.taller_info), mini=A.mini;
 const certs=[...O.filter(o=>o.cert).map(o=>({id:o.cert.id,titulo:o.titulo})),...CERTS];
 const zonas=(A.zonas||[]).filter(z=>z.estado!=="inferido");
 const lugar=(A.directorio&&A.directorio.municipio)||String(A.ubicacion||"").split(" · ")[0];
 $("#app").innerHTML=`
 <section class="quien" id="inicio">
  <img src="${esc(A.retrato)}" alt="${esc(A.retrato_alt||A.nombre)}" width="400" height="400">
  <div><h1>${esc(A.nombre)}</h1>
   <p class="zona">${zonas.map(z=>`<span style="background:${esc(z.color)}">${tx("Zona {n}",{n:esc(z.n)})}</span>`).join("")}<span class="lugar">${esc(lugar)}</span></p>
   ${clases?`<a class="clases" href="#clases"><i aria-hidden="true"></i>${tx("Da clases")} ›</a>`:""}${galeria?`<a class="clases" href="#taller"><i aria-hidden="true"></i>${tx("Galería abierta a clientes")} ›</a>`:""}</div>
 </section>
 ${O.length?`<section id="obra" aria-labelledby="hObra"><div class="cab"><h2 id="hObra">${tx("Obra")} <small id="nDisp"></small></h2><span class="cur" id="cur" role="group" aria-label="${tx("Moneda")}"></span></div>
  <ul class="grid" id="grid"></ul>
  <button type="button" class="vermas" id="verMas" hidden></button>
  ${certs.length?`<ul class="certs">${certs.map(c=>`<li><a class="cert" href="/certificado/${esc(c.id)}">${tx("Con certificado")}: ${esc(c.titulo)} ›</a></li>`).join("")}</ul>`:""}
 </section>`:""}
 <section class="mas">
  ${fold("eventos",tx("Eventos"),eventos())}
  ${fold("historia",tx("Su historia"),historia())}
  ${clases?fold("clases",tx("Clases"),espacio()):""}
  ${!clases&&A.taller_info&&!mini?fold("taller",A.taller_info.kicker||A.taller_info.nombre,espacio()):""}
  ${mini?"":fold("encargo",tx("Encargos"),encargo())}
  ${fold("ciudad",tx("En la ciudad"),ciudad())}
  ${especiales()}
  ${fold("videos",tx("Videos"),lista([A.video_principal,...((A.videos&&A.videos.items)||[])].filter(Boolean).map(video)))}
  ${fold("resis77e","Resis77e",resis())}
  ${mini?"":fold("trayectoria",tx("Trayectoria"),trayectoria())}
  ${mini?"":fold("faq",tx("Preguntas"),preguntas())}
 </section>
 <p class="pie-artista">${A.ig?ext("https://www.instagram.com/"+A.ig+"/","@"+A.ig):""}${A.retrato_credito===""?"":`<small>${esc(A.retrato_credito||tx("Foto: CUCO ARTS"))}</small>`}</p>`;
 pintaGrid();
 pintaEventos();
 const ev=$("#eventos");if(ev)ev.open=eventosDe().some(e=>enCurso(e)||e.inicio>HOY);
 if(O.length){$("#verMas").onclick=masObra;if(window.CUCO_MONEDA)CUCO_MONEDA.mount($("#cur"))}
 const f=$("#form");if(f)f.onsubmit=enviar;
}

/* toda la tarjeta lleva a la ficha de la tienda; orden: disponibles, apartadas, vendidas. Se ven por tandas */
const ancho=()=>matchMedia("(min-width:760px)").matches;
const base=()=>ancho()?12:10, paso=()=>ancho()?24:20;
let ver=0; /* cuántas se piden ver; 0 = la primera tanda */
const rango=o=>ya(o)?0:o.apartada?1:2;
/* si faltarían 2 o menos, se muestran todas */
const tope=(n,total)=>total-n<=2?total:n;
function pintaGrid(){
 const g=$("#grid");if(!g)return;
 const L=O.slice().sort((a,b)=>rango(a)-rango(b)), total=L.length, n=tope(ver||base(),total), disp=O.filter(ya).length;
 $("#nDisp").textContent=disp?tx(disp===1?"1 disponible":"{n} disponibles",{n:disp}):"";
 g.innerHTML=L.slice(0,n).map((o,i)=>`<li><a href="${esc(PI.obra(o.id))}">
  <span class="marco"><img src="${esc(cdn(o.imgs[0],540))}" alt="${esc(o.titulo)}" width="540" height="540"${i>3?' loading="lazy"':""}></span>
  <span class="t">${esc(o.titulo)}</span><span class="p">${ya(o)?money(o.precio):""}${sello(o)?`<em>${sello(o)}</em>`:""}</span></a>${o.cert?`<a class="cert" href="/certificado/${esc(o.cert.id)}">${tx("Con certificado")} ›</a>`:""}</li>`).join("");
 const b=$("#verMas");b.hidden=total<=tope(base(),total);
 b.textContent=n<total?tx("Ver más ({n})",{n:total-n}):tx("Ver menos");
}
function masObra(){
 const total=O.length, n=tope(ver||base(),total), b=$("#verMas");
 if(n<total){ver=n+paso();pintaGrid();const a=$("#grid").children[n];if(a)a.querySelector("a").focus({preventScroll:true})}
 else{ver=0;pintaGrid();b.scrollIntoView({block:"center",behavior:"instant"})}
}
if(window.CUCO_MONEDA)CUCO_MONEDA.onChange(()=>{if(O&&$("#grid"))pintaGrid()});

/* los enlaces ya compartidos (#historia, #encargo, #clases...) abren su sección */
const OTRO={taller:["clases","historia"],reconocimiento:["historia"],"donde-verlo":["eventos","ciudad"],certificados:["obra"],conoce:["videos"]};
/* la cabecera y el pie llegan después: se vuelve a colocar mientras la página crece, hasta que la persona se mueva */
let suelta=()=>{};
function fija(mueve){
 suelta();
 const ro=new ResizeObserver(mueve), ev=["wheel","touchstart","pointerdown","keydown"];
 const fin=()=>{ro.disconnect();clearTimeout(t);ev.forEach(e=>removeEventListener(e,fin))};
 const t=setTimeout(fin,4000);ev.forEach(e=>addEventListener(e,fin,{passive:true}));
 ro.observe(document.body);suelta=fin;mueve();
}
function abreHash(){
 const h=location.hash.slice(1);if(!h)return;
 const el=[h,...(OTRO[h]||[])].map(id=>document.getElementById(id)).find(Boolean);if(!el)return;
 for(let d=el.closest("details");d;d=d.parentElement.closest("details"))d.open=true;
 fija(()=>el.scrollIntoView({behavior:"instant"}));
}
history.scrollRestoration="manual";
const guarda=()=>{if(O&&$("#app .quien"))history.replaceState({...history.state,perfil:{ver,y:scrollY,abiertas:[...document.querySelectorAll(".mas>details[open]")].map(d=>d.id)}},"")};
/* al salir por un enlace (la ficha) y, por si acaso, al ocultarse la página */
addEventListener("click",e=>{const x=e.target.closest("a[href]");if(x&&x.getAttribute("href").charAt(0)!=="#")guarda()},true);
addEventListener("pagehide",guarda);
addEventListener("hashchange",abreHash);
document.addEventListener("click",e=>{if(e.target.closest('a[href="#clases"]'))setTimeout(abreHash)});

function enviar(e){
 e.preventDefault();
 const v=id=>$("#"+id).value.trim(), err=$("#q_err");
 const tipo=($('input[name="tipo"]:checked')||{}).value||"";
 if($("#q_web").value)return;
 if(!v("q_nom")||v("q_tel").replace(/\D/g,"").length<10){err.textContent=tx("Escribe tu nombre y un WhatsApp de 10 dígitos.");err.hidden=false;return}
 err.hidden=true;
 const txt=[tx("Hola, quiero hacer un encargo con {n}.",{n:A.nombre}),`${tx("Qué:")} ${tipo}`,v("q_desc")&&`${tx("Idea:")} ${v("q_desc")}`,v("q_med")&&`${tx("Medida:")} ${v("q_med")}`,v("q_fecha")&&`${tx("Para cuándo:")} ${v("q_fecha")}`,v("q_pres")&&`${tx("Presupuesto:")} ${v("q_pres")}`,`${tx("Nombre:")} ${v("q_nom")}`,`WhatsApp: ${v("q_tel")}`].filter(Boolean).join("\n");
 const url="https://wa.me/"+A.whatsapp+"?text="+encodeURIComponent(txt);
 /* si el navegador no deja abrir otra pestaña, se va en la misma */
 const w=window.open(url,"_blank");if(w)w.opener=null;else location.href=url;
}
boot();

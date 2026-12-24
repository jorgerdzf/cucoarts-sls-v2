/* Encabezado y pie HOMOLOGADOS con el resto de cucoarts.com para las páginas de artistas (prototipo).
   Se incluye con UNA línea:  <script src="sitio/sitio.js" data-tag="/artistas" data-tag-href="./" defer></script>
   (rutas relativas a la página; en certificado/: src="../sitio/sitio.js"). Atributos: data-tag = etiqueta amarilla rotada,
   data-tag-href = a dónde lleva, data-default-theme = "dark" para fijar el modo noche si la persona no ha elegido.
   Hace: (1) oculta el encabezado viejo de la página (queda en el DOM para que su JS no falle), (2) pinta el encabezado igual al de la
   landing y /mty: logo con máscara, etiqueta, pastilla sol/luna y botón Menú (sitemenu.js), (3) reemplaza el pie por el pie global.
   Para revertir: quitar la línea de inclusión de la página. */
(function(){
 const me=document.currentScript;
 const base=me.src.replace(/[^/]*$/,"");
 const TAG=me.dataset.tag||"/artistas",TAGHREF=me.dataset.tagHref||"./",DEF=me.dataset.defaultTheme||"";
 const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const r=document.documentElement;
 {const st=document.createElement("style");st.textContent="html.sh-on .sh-old{display:none!important}";document.head.appendChild(st);
  const lk=document.createElement("link");lk.rel="stylesheet";lk.href=base+"sitio.css";document.head.appendChild(lk)}
 /* los perfiles y el directorio traen su idioma en la página (/en/…); el certificado solo sigue la elección guardada */
 const PAG=r.dataset.cucoLang;
 const LANG=PAG||(()=>{try{return localStorage.getItem("cucoarts-lang")==="en"?"en":"es"}catch(e){return "es"}})();
 const T={es:{day:"Modo día",night:"Modo noche",toDay:"Cambiar a modo día",toNight:"Cambiar a modo noche"},
  en:{day:"Day mode",night:"Night mode",toDay:"Switch to day mode",toNight:"Switch to night mode"}}[LANG];
 const SUN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
 const MOON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/></svg>';

 /* tema: misma llave que todo cucoarts.com */
 const stored=()=>{try{return localStorage.getItem("cucoarts-theme")}catch(e){return null}};
 const eff=()=>r.dataset.theme||DEF||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");
 if(!r.dataset.theme){const s=stored();if(s)r.dataset.theme=s;else if(DEF)r.dataset.theme=DEF}

 /* encabezado */
 const hd=document.createElement("header");hd.className="sh-top";
 hd.innerHTML=`<div class="sh-wrap"><a class="cl-logo" href="/" aria-label="CUCO ARTS · cucoarts.com"><span class="cl-sr">CUCO ARTS</span></a><a class="mtytag" href="${esc(TAGHREF)}" aria-label="${esc(TAG)}">${esc(TAG)}</a><nav class="nav sh-nav" aria-label="Cucoarts.com"><button class="pill sh-theme" type="button" id="shTheme"></button></nav></div>`;
 const old=document.querySelector("body > header.top:not(.sh-top)");
 if(old){old.before(hd);old.classList.add("sh-old")}else document.body.insertBefore(hd,document.body.firstChild);
 r.classList.add("sh-on");
 /* barra de herramientas (opcional): data-move="#cur,#lang" mueve controles del encabezado viejo (su JS sigue funcionando);
    data-links="Texto|ruta,Texto|ruta" agrega enlaces. Sin ninguno, no se crea. */
 {const mv=(me.dataset.move||"").split(",").map(x=>x.trim()).filter(Boolean),lk=(me.dataset.links||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(mv.length||lk.length){const bar=document.createElement("div");bar.className="sh-bar";const w=document.createElement("div");w.className="sh-bar-in";
   lk.forEach(x=>{const [t,h]=x.split("|");const a=document.createElement("a");a.className="mono sh-link";a.href=h;a.textContent=t;w.appendChild(a)});
   mv.forEach(sel=>{const el=document.querySelector(sel);if(el)w.appendChild(el)});
   bar.appendChild(w);hd.after(bar)}}
 const tb=hd.querySelector("#shTheme");
 function paintTheme(){const d=eff()==="dark";tb.innerHTML=(d?SUN:MOON)+'<span class="cl-hide-s">'+(d?T.day:T.night)+"</span>";tb.setAttribute("aria-label",d?T.toDay:T.toNight);tb.setAttribute("aria-pressed",String(d));
  const m=document.querySelector("meta[name=theme-color]");if(m)m.content=d?"#161616":"#F5F1F1";
  const o=document.getElementById("theme");if(o)o.textContent=d?T.day:T.night}
 tb.onclick=()=>{const n=eff()==="dark"?"light":"dark";r.dataset.theme=n;try{localStorage.setItem("cucoarts-theme",n)}catch(e){}paintTheme()};
 window.addEventListener("storage",e=>{if(e.key==="cucoarts-theme"&&e.newValue){r.dataset.theme=e.newValue;paintTheme()}});
 paintTheme();

 /* idioma, modo, cuenta y carrito: /sitio/cabecera.js (antes del menú). Donde no hay inglés (certificado), sin botón de idioma.
    Cambiar de idioma: la misma vista en la otra dirección, como en la tienda */
 let bi=null;
 if(PAG){bi=document.createElement("button");bi.type="button";bi.hidden=true;hd.querySelector(".sh-nav").appendChild(bi);
  bi.onclick=()=>{const en=LANG==="en";try{localStorage.setItem("cucoarts-lang",en?"es":"en")}catch(e){}
   const p=en?location.pathname.replace(/^\/en(?=\/)/,""):"/en"+location.pathname;location.assign(p+location.search+location.hash)}}
 const cab=document.createElement("script");cab.src=new URL("/sitio/cabecera.js",me.src).href;cab.async=false;
 cab.onload=()=>window.CUCOCAB.montar({caja:hd.querySelector(".sh-nav"),tema:tb,idioma:bi,lang:()=>LANG});document.body.appendChild(cab);

 /* menú del sitio (copia de sitemenu.js de /mty) */
 const l=document.createElement("link");l.rel="stylesheet";l.href=base+"sitemenu.css";document.head.appendChild(l);
 const sc=document.createElement("script");sc.src=base+"sitemenu.js";sc.async=false;document.body.appendChild(sc);

 /* pie global: /sitio/pie.js (el mismo en todo el sitio). El pie propio de la página queda oculto */
 const origen=location.pathname.indexOf("/certificado")===0?"certificado":"artistas";
 function ensureFooter(){
  if(!window.CUCOPIE)return;
  const oldf=[...document.querySelectorAll("footer:not(.cf)")].filter(f=>!f.closest(".modal,.fpop")).pop();
  if(oldf)oldf.classList.add("sh-old");
  window.CUCOPIE.montar({tras:oldf,origen,lang:()=>LANG});
 }
 const pie=document.createElement("script");pie.src=new URL("/sitio/pie.js",me.src).href;pie.onload=ensureFooter;document.body.appendChild(pie);
 const app=document.getElementById("app");
 if(app)new MutationObserver(ensureFooter).observe(app,{childList:true});
 window.SITIO={ensureFooter,paintTheme};
})();

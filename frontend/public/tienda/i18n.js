/* Idioma de la tienda. Lo fija la página: /tienda/ es español y /en/tienda/ es inglés (<html lang>). El texto en
   español es la llave; el inglés vive en en.js, que solo carga la versión en inglés. Lo que falte se ve en español.
   Uso: I18N.tr("Quedan {n}",{n:2}) · I18N.dato(técnica o medidas) */
window.I18N=(function(){
"use strict";
const en=document.documentElement.lang.slice(0,2)==="en", D=(en&&window.CUCO_EN)||{ui:{},datos:{}};
const llena=(s,v)=>v?s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):s;
const tr=(s,v)=>llena(Object.prototype.hasOwnProperty.call(D.ui,s)?D.ui[s]:s,v);
/* datos del catálogo: técnica, medidas, sello, ubicación. Admite «técnica · año». */
const dato=s=>{
  if(!en||!s)return s;
  if(Object.prototype.hasOwnProperty.call(D.datos,s))return D.datos[s];
  const m=/^(.*?)( · .*)$/.exec(s);
  if(m)return dato(m[1])+m[2];
  return s.replace(/ cm de diámetro$/," cm diameter");
};
/* cambiar de idioma: la misma vista (hash y consulta) en la otra dirección */
const b=document.getElementById("idioma");
if(b)b.onclick=()=>{
  try{localStorage.setItem("cucoarts-lang",en?"es":"en")}catch(e){}
  const r=location.pathname, p=en?r.replace(/^\/en(?=\/)/,""):/^\/tienda\//.test(r)?"/en"+r:"/en/tienda/index.html";
  location.assign(p+location.search+location.hash);
};
return{en,lang:en?"en":"es",local:en?"en-US":"es-MX",tr,dato,extra:D};
})();

/* Modo día / noche en las páginas de texto: misma llave que el resto del sitio. */
(function(){
"use strict";
var b=document.getElementById("tema"),r=document.documentElement;
var en=r.lang.slice(0,2)==="en";
var l=document.getElementById("idioma");
if(l)l.onclick=function(){try{localStorage.setItem("cucoarts-lang",en?"es":"en")}catch(e){}location.assign((en?location.pathname.replace(/^\/en(?=\/)/,""):"/en"+location.pathname)+location.search+location.hash)};
var oscuro=function(){return r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches};
var pinta=function(){b.textContent=oscuro()?(en?"Day mode":"Modo día"):(en?"Night mode":"Modo noche")};
b.onclick=function(){var n=oscuro()?"light":"dark";r.dataset.theme=n;try{localStorage.setItem("cucoarts-theme",n)}catch(e){}pinta()};
pinta();
})();

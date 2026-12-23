/* Modo día / noche en las páginas de texto: misma llave que el resto del sitio. */
(function(){
"use strict";
var b=document.getElementById("tema"),r=document.documentElement;
var oscuro=function(){return r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme:dark)").matches};
var pinta=function(){b.textContent=oscuro()?"Modo día":"Modo noche"};
b.onclick=function(){var n=oscuro()?"light":"dark";r.dataset.theme=n;try{localStorage.setItem("cucoarts-theme",n)}catch(e){}pinta()};
pinta();
})();

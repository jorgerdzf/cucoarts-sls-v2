/* Pajarito Correoppola × CUCO ARTS, reutilizable.
   Usar: incluir pajarito.css y pajarito.js, y pintar Pajarito.html() (o Pajarito.html({tam:96})).
   El toque funciona solo, aunque se agregue después. Otra ruta de imagen: Pajarito.html({src:"/img/..."}).
   Al usarlo, conservar el crédito a Correoppola. */
window.Pajarito=(function(){
"use strict";
const GESTOS=[
  [{transform:"translateY(0) scale(1)"},{transform:"translateY(4%) scale(1.12,.86)",offset:.15},{transform:"translateY(-24%) scale(.93,1.1)",offset:.45},{transform:"translateY(0) scale(1.1,.9)",offset:.75},{transform:"translateY(0) scale(1)"}],
  [{transform:"rotate(0) scale(1)"},{transform:"rotate(180deg) scale(1.15)",offset:.5},{transform:"rotate(360deg) scale(1)"}],
  [0,-16,14,-11,8,-4,0].map(g=>({transform:`rotate(${g}deg)`}))
];
const PINTURA=["#D9FF6A","#FF5C8A","#5CF2E0","#FFF3A8"];
let gesto=0;
function reacciona(b){
  if(!b.animate||matchMedia("(prefers-reduced-motion:reduce)").matches||b.getAnimations().length)return;
  b.animate(GESTOS[gesto++%GESTOS.length],{duration:750,easing:"ease-in-out"});
  const caja=b.parentNode, d=caja.offsetWidth;
  for(let k=0;k<10;k++){
    const g=document.createElement("i"),a=(k/10)*2*Math.PI+gesto,r=d*(.6+(k%3)*.09),x=Math.cos(a)*r,y=Math.sin(a)*r;
    g.className="pajarito-gota";g.style.background=PINTURA[k%PINTURA.length];caja.appendChild(g);
    g.animate([{transform:"translate(0,0) scale(.4)",opacity:1},{transform:`translate(${x}px,${y}px) scale(1)`,opacity:1,offset:.7},{transform:`translate(${x}px,${y+14}px) scale(.2)`,opacity:0}],{duration:800,easing:"cubic-bezier(.2,.7,.4,1)"}).onfinish=()=>g.remove();
  }
}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest(".pajarito-toca");if(b)reacciona(b)});
const html=({tam,src="/tienda/img/correoppola-x-cuco.svg"}={})=>`<span class="pajarito"${tam?` style="--tam:${Number(tam)}px"`:""}><button type="button" class="pajarito-toca" data-f="pajaro" aria-label="${window.I18N?I18N.tr("Saludar al pajarito"):"Saludar al pajarito"}"><img class="pajaro" src="${src}" alt=""></button></span>`;
return{html,reacciona};
})();

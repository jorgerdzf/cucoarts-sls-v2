/* Visor de fotos con zoom sobre el archivo original. Toque o clic acerca; rueda, pellizco y arrastre. */
(()=>{
  const tr=I18N.tr, d=document.createElement("dialog");d.id="lupa";d.setAttribute("aria-label",tr("Foto ampliada"));
  d.innerHTML='<div class="area"><img alt=""></div><button type="button" class="cierra" aria-label="'+tr("Cerrar")+'">×</button><button type="button" class="ant" aria-label="'+tr("Foto anterior")+'">←</button><button type="button" class="sig" aria-label="'+tr("Foto siguiente")+'">→</button><p class="dice" role="status"></p>';
  document.body.appendChild(d);
  const area=d.querySelector(".area"),img=d.querySelector("img"),dice=d.querySelector(".dice");
  let fotos=[],n=0,s=1,x=0,y=0,dedos=new Map(),movio=false,separa=0;
  const tope=()=>Math.max(3,(img.naturalWidth||0)/(img.clientWidth||1));
  const original=u=>u.replace(/\/fotos\/v1\/(web|w\d+)\//,"/fotos/v1/zoom/").replace(/([?&])width=\d+&?/,"$1").replace(/[?&]$/,"");
  function pinta(){
    const mx=Math.max(0,(img.clientWidth*s-area.clientWidth)/2),my=Math.max(0,(img.clientHeight*s-area.clientHeight)/2);
    x=Math.min(mx,Math.max(-mx,x));y=Math.min(my,Math.max(-my,y));
    img.style.transform=`translate(${x}px,${y}px) scale(${s})`;area.classList.toggle("cerca",s>1);
  }
  /* acerca dejando quieto el punto bajo el dedo */
  function zoom(nuevo,px,py){
    nuevo=Math.min(tope(),Math.max(1,nuevo));
    const r=area.getBoundingClientRect(),cx=(px??r.left+r.width/2)-r.left-r.width/2,cy=(py??r.top+r.height/2)-r.top-r.height/2;
    x=cx-(cx-x)*nuevo/s;y=cy-(cy-y)*nuevo/s;s=nuevo;pinta();
  }
  function ve(i){
    n=(i+fotos.length)%fotos.length;s=1;x=y=0;img.style.transform="";
    img.alt=fotos[n].alt;dice.textContent=tr("Cargando en máxima calidad…");
    img.src=original(fotos[n].src);
  }
  img.onload=()=>{dice.textContent=`${fotos.length>1?n+1+" / "+fotos.length+" · ":""}${img.naturalWidth} × ${img.naturalHeight} px`};
  img.onerror=()=>{dice.textContent=tr("No pudimos cargar la foto.")};
  function abre(el){
    fotos=[...document.querySelectorAll(".galeria .foto img")];
    d.querySelectorAll(".ant,.sig").forEach(b=>b.hidden=fotos.length<2);
    d.showModal();ve(fotos.indexOf(el));
  }
  document.addEventListener("click",e=>{const i=e.target.closest(".galeria .foto img");if(i)abre(i)});
  document.addEventListener("keydown",e=>{
    if(d.open){if(e.key==="ArrowLeft")ve(n-1);else if(e.key==="ArrowRight")ve(n+1);else if(e.key==="+")zoom(s*1.5);else if(e.key==="-")zoom(s/1.5);return}
    if(e.key==="Enter"&&e.target.matches(".galeria .foto img"))abre(e.target);
  });
  d.querySelector(".cierra").onclick=()=>d.close();
  d.querySelector(".ant").onclick=()=>ve(n-1);d.querySelector(".sig").onclick=()=>ve(n+1);
  area.addEventListener("wheel",e=>{e.preventDefault();zoom(s*(e.deltaY<0?1.2:1/1.2),e.clientX,e.clientY)},{passive:false});
  area.onpointerdown=e=>{area.setPointerCapture(e.pointerId);if(!dedos.size)movio=false;dedos.set(e.pointerId,[e.clientX,e.clientY]);separa=0};
  area.onpointermove=e=>{
    const a=dedos.get(e.pointerId);if(!a)return;
    const dx=e.clientX-a[0],dy=e.clientY-a[1];if(Math.abs(dx)+Math.abs(dy)>3)movio=true;else if(!movio)return;
    dedos.set(e.pointerId,[e.clientX,e.clientY]);
    if(dedos.size===2){
      const [p,q]=[...dedos.values()],ahora=Math.hypot(p[0]-q[0],p[1]-q[1]);
      if(separa)zoom(s*ahora/separa,(p[0]+q[0])/2,(p[1]+q[1])/2);
      separa=ahora;
    }else{x+=dx;y+=dy;pinta()}
  };
  area.onpointerup=e=>{dedos.delete(e.pointerId);separa=0;if(!movio&&!dedos.size)zoom(s>1?1:Math.min(tope(),3),e.clientX,e.clientY)};
  area.onpointercancel=e=>{dedos.delete(e.pointerId);separa=0};
  addEventListener("hashchange",()=>d.open&&d.close());
})();

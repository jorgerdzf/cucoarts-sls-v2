/* Elige el tamaño de una foto. Propias (/fotos/v1/web/…): carpetas w360, w540, w800 o web (lado largo 1200).
   Las que aún vienen de Shopify usan ?width=. Ninguna se recorta. */
window.Foto=(()=>{
  const propia=u=>u.startsWith("/fotos/v1/web/");
  const url=(u,w)=>!propia(u)?u+(u.includes("?")?"&":"?")+"width="+w:w>800?u:u.replace("/web/",w<=360?"/w360/":w<=540?"/w540/":"/w800/");
  return {propia,url};
})();

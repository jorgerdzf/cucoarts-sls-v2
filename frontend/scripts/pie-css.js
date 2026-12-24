/* Genera public/sitio/pie.css a partir de los estilos del pie de React (footer.css y captura.css), para que las páginas
 * estáticas se vean igual. Correr al cambiar cualquiera de los dos:  node scripts/pie-css.js */
const fs = require('fs'), path = require('path');
const lee = (f) => fs.readFileSync(path.join(__dirname, '../src/components', f), 'utf8').replace(/\r\n/g, '\n');
const css = '/* Generado por scripts/pie-css.js. No editar a mano. */\n'
  + "/* primero se anulan estilos generales de la página con los mismos nombres (.top, details, summary…); el pie los redefine abajo */\n.cf :where(.top,.id,.firma,.hablar,.redes,details,summary,ul,li){position:static;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none;height:auto;min-height:0;z-index:auto;color:inherit}\n"
  + lee('navigation/footer.css')
    .replace(/url\(\.\.\/landing\/assets\/fonts\/neue-montreal-(400|500|700)\.otf\)/g, (_, p) => `url(/mty/fonts/NeueMontreal-${{ 400: 'Regular', 500: 'Medium', 700: 'Bold' }[p]}.otf)`)
    .replace(/\.\.\/landing\/assets\/logo-cuco-mask\.png/g, '/mty/img/logo-cuco-mask.png')
  + lee('captura/captura.css')
  + `/* solo páginas estáticas: que sus estilos generales (a, button, h2, footer) no cambien el pie */
footer.cf{border:0;border-top:6px solid #F7D649;margin:0;background:#232322;color:#F5F1F1}
footer.cf.cf-aire{margin-top:56px}
.cf h2{text-transform:uppercase}
.cf button{box-shadow:none;transform:none;transition:none;min-width:0}
.cf section.cc{padding:0;background:none;margin:0 0 28px}
.cf button.cc-toggle{min-height:60px;margin:0;padding:12px 16px;border:0;border-radius:0;justify-content:space-between;background:none;color:#F5F1F1;font:400 16px/1.35 "Neue Montreal","Helvetica Neue",Arial,sans-serif}
.cf button.cc-send{min-height:48px;padding:10px 26px;border:2px solid #F7D649;border-radius:0;background:#F7D649;color:#232322;font:700 14px/1.2 "Courier New",Courier,monospace}
.cf button.cc-send:hover{background:#EA663D;border-color:#EA663D}
.cf .cc input:not([type=checkbox]){background:#F5F1F1;color:#232322;border-radius:0}
.cf .cc-fine a{min-height:0}
.cf2 details>summary::before,.cf2 details>summary::after,.cf li::before{content:none}
@media(max-width:760px){.cf.cf2 section.cc{margin-bottom:14px}.cf.cf2 button.cc-toggle{min-height:48px;padding:6px 14px}}
.cf-extra{padding-top:16px;font:12px/1.6 "Courier New",Courier,monospace;letter-spacing:.06em;color:#C1C68F}
.cf .cf-extra p{margin:0;color:#C1C68F}
.cf .cf-extra a{color:#F5F1F1}
.cf .cf-extra .hash{display:flex;flex-wrap:wrap;gap:14px;font:inherit;color:#C1C68F}
.cf .cf-extra .hash span{color:#C1C68F}
.cf2 a.btn{margin:0;background:none;color:#F5F1F1;box-shadow:none;transform:none;border-radius:999px}
.cf2 a.btn.wa{background:#C8F34A;color:#232322}
.cf2 a.btn:hover{background:#EA663D;color:#232322}
html.iman footer.cf{scroll-snap-align:end}
@media(max-width:760px){body:has(.mbar) footer.cf{padding-bottom:96px}}
@media(max-width:759px){body.con-compra footer.cf{padding-bottom:96px}}
@media print{footer.cf .cc,footer.cf .redes{display:none}}
`;
fs.writeFileSync(path.join(__dirname, '../public/sitio/pie.css'), css);
console.log('public/sitio/pie.css');

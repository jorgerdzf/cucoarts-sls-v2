// Prueba local de viewer-request.js (sin tocar AWS): node infra/cloudfront/test-local.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const code = fs.readFileSync(path.join(__dirname, 'viewer-request.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(code, ctx);

const ev = (uri, host = 'cucoarts.com', qs = {}) => ({ request: { uri, method: 'GET', querystring: qs, headers: { host: { value: host } }, cookies: {} } });
const cases = [
  // [uri, host, query, esperado]
  ['/', 'cucoarts.com', {}, { pass: '/' }],
  ['/index.html', 'cucoarts.com', {}, { pass: '/index.html' }],
  ['/husky', 'cucoarts.com', {}, { uri: '/husky/index.html' }],
  ['/husky/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/husky' }],
  ['/Husky', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/husky' }],
  ['/en', 'cucoarts.com', {}, { uri: '/en/index.html' }],
  ['/en/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/en' }],
  ['/en/husky', 'cucoarts.com', {}, { uri: '/en/husky/index.html' }],
  ['/murales', 'cucoarts.com', {}, { uri: '/murales/index.html' }],
  ['/murales/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/murales' }],
  ['/Murales', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/murales' }],
  ['/en/murals', 'cucoarts.com', {}, { uri: '/en/murals/index.html' }],
  ['/murales', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/murales' }],
  ['/arte-por-encargo', 'cucoarts.com', {}, { uri: '/arte-por-encargo/index.html' }],
  ['/arte-por-encargo/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/arte-por-encargo' }],
  ['/en/custom-art', 'cucoarts.com', {}, { uri: '/en/custom-art/index.html' }],
  ['/descubre-monterrey', 'cucoarts.com', {}, { uri: '/descubre-monterrey/index.html' }],
  ['/en/discover-monterrey', 'cucoarts.com', {}, { uri: '/en/discover-monterrey/index.html' }],
  ['/descubre-monterrey/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/descubre-monterrey' }],
  ['/arte-por-encargo', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/arte-por-encargo' }],
  ['/privacidad', 'cucoarts.com', {}, { uri: '/privacidad/index.html' }],
  ['/privacy', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/privacidad' }],
  ['/PrivacyNotice', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/privacidad' }],
  ['/Cities', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/' }],
  ['/Services', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/' }],
  ['/Faq', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/#faq' }],
  ['/Connect', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/' }],
  ['/mty', 'cucoarts.com', {}, { uri: '/mty/index.html' }],
  ['/tienda', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/index.html' }],
  ['/tienda/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/index.html' }],
  ['/tienda/app.js', 'cucoarts.com', {}, { pass: '/tienda/app.js' }],
  ['/certificado/CA-2026-001', 'cucoarts.com', {}, { uri: '/certificado/index.html' }],
  ['/artistas', 'cucoarts.com', {}, { uri: '/artistas/directorio/index.html' }],
  ['/artistas/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/artistas' }],
  ['/artistas/eliezer-blanco', 'cucoarts.com', {}, { uri: '/artistas/eliezer-blanco/index.html' }],
  ['/artistas/Eliezer-Blanco/', 'cucoarts.com', {}, { uri: '/artistas/eliezer-blanco/index.html' }],
  ['/artistas/jhoseph-mata', 'cucoarts.com', {}, { uri: '/artistas/jhoseph-mata/index.html' }],
  ['/artistas/datos/eliezer-blanco.json', 'cucoarts.com', {}, { pass: '/artistas/datos/eliezer-blanco.json' }],
  ['/artistas/smuter', 'cucoarts.com', {}, { uri: '/artistas/smuter/index.html' }],
  ['/artistas/nadie', 'cucoarts.com', {}, { uri: '/artistas/nadie/index.html' }],
  ['/certificado/ca-2026-001', 'cucoarts.com', {}, { uri: '/certificado/index.html' }],
  ['/certificado/CA-2026-001/', 'cucoarts.com', {}, { uri: '/certificado/index.html' }],
  ['/certificado/pdf.html', 'cucoarts.com', {}, { pass: '/certificado/pdf.html' }],
  ['/certificado/img/qr-CA-2026-001.svg', 'cucoarts.com', {}, { pass: '/certificado/img/qr-CA-2026-001.svg' }],
  ['/certificado/CA-2026', 'cucoarts.com', {}, { pass: '/certificado/CA-2026' }],
  ['/expo-halloween-2023', 'cucoarts.com', {}, { uri: '/expo-halloween-2023/index.html' }],
  ['/expo-halloween-2023/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/expo-halloween-2023' }],
  ['/nosotros', 'cucoarts.com', {}, { uri: '/nosotros/index.html' }],
  ['/nosotros/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/nosotros' }],
  ['/us', 'cucoarts.com', {}, { uri: '/nosotros/index.html' }],
  ['/mty/arte-urbano', 'cucoarts.com', {}, { uri: '/mty/arte-urbano/index.html' }],
  ['/mty/arte-urbano/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/mty/arte-urbano' }],
  ['/en/mty/arte-urbano', 'cucoarts.com', {}, { uri: '/en/mty/arte-urbano/index.html' }],
  ['/en/mty/arte-urbano/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/en/mty/arte-urbano' }],
  ['/mty/arte-urbano', 'cucoarts.com', { og: { value: '3' } }, { uri: '/mty/arte-urbano/og-3.html' }],
  ['/en/mty/arte-urbano', 'cucoarts.com', { og: { value: '6' } }, { uri: '/en/mty/arte-urbano/og-6.html' }],
  ['/mty/arte-urbano', 'cucoarts.com', { og: { value: '9' } }, { uri: '/mty/arte-urbano/index.html' }],
  ['/ripple', 'cucoarts.com', {}, { uri: '/ripple/index.html' }],
  ['/ripple/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple' }],
  ['/ripple/mty', 'cucoarts.com', {}, { uri: '/ripple/mty/index.html' }],
  ['/ripple/mty/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty' }],
  ['/RIPPLE/MTY', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty' }],
  ['/ripple/mty', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty' }],
  ['/ripple/mty/img/lunes-3-mensual.png', 'cucoarts.com', {}, { pass: '/ripple/mty/img/lunes-3-mensual.png' }],
  ['/mty_vs_art', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty' }],
  ['/mty_vs_art/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty' }],
  ['/MTY_VS_ART', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty' }],
  ['/mty_vs_art', 'cucoarts.com', { utm_source: { value: 'evento' }, utm_content: { value: 'fama-26' } }, { redirect: 'https://cucoarts.com/ripple/mty?utm_source=evento&utm_content=fama-26' }],
  ['/mty_vs_art/img/lunes-3-mensual.png', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/ripple/mty/img/lunes-3-mensual.png' }],
  ['/mty_vs_art', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/mty_vs_art' }],
  ['/mty/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/mty' }],
  ['/MTY', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/mty' }],
  ['/mty', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/mty' }],
  ['/mty/img/p-marco.jpg', 'cucoarts.com', {}, { pass: '/mty/img/p-marco.jpg' }],
  ['/rob', 'cucoarts.com', {}, { pass: '/rob' }],
  ['/rob/', 'cucoarts.com', {}, { redirect: 'https://cucoarts.com/rob' }],
  ['/static/js/main.abc.js', 'cucoarts.com', {}, { pass: '/static/js/main.abc.js' }],
  ['/sitemap.xml', 'cucoarts.com', {}, { pass: '/sitemap.xml' }],
  ['/404.html', 'cucoarts.com', {}, { pass: '/404.html' }],
  ['/rob-galeria/foto.jpg', 'cucoarts.com', {}, { pass: '/rob-galeria/foto.jpg' }],
  ['/no-existe-xyz', 'cucoarts.com', {}, { pass: '/no-existe-xyz' }],
  ['/', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/' }],
  ['/husky', 'www.cucoarts.com', { utm_source: { value: 'ig' } }, { redirect: 'https://cucoarts.com/husky?utm_source=ig' }],
  ['/rob', 'www.cucoarts.com', {}, { redirect: 'https://cucoarts.com/rob' }],
  // store.cucoarts.com (Shopify) → tienda propia
  ['/products/florecer-mx-original-painting', 'store.cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/obra/florecer-mx-original-painting.html' }],
  ['/collections/all/products/Florecer-MX-original-painting/', 'store.cucoarts.com', { utm_source: { value: 'ig' } }, { redirect: 'https://cucoarts.com/tienda/obra/florecer-mx-original-painting.html?utm_source=ig' }],
  ['/policies/shipping-policy', 'store.cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/envios.html' }],
  ['/', 'store.cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/index.html' }],
  ['/collections/all', 'store.cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/index.html' }],
  ['/constructor', 'store.cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/index.html' }],
  ['/tienda/obra/florecer-mx-original-painting.html', 'cucoarts.com', {}, { pass: '/tienda/obra/florecer-mx-original-painting.html' }],
  ['/products/%F0%9F%9A%A6-alto-mx-original-painting', 'store.cucoarts.com', {}, { redirect: 'https://cucoarts.com/tienda/obra/%f0%9f%9a%a6-alto-mx-original-painting.html' }],
  ['/products/x', 'cucoarts.com', {}, { pass: '/products/x' }],
];
let bad = 0;
for (const [uri, host, qs, exp] of cases) {
  const r = ctx.handler(ev(uri, host, qs));
  let got, ok;
  if (r.statusCode) { got = '301 → ' + r.headers.location.value; ok = r.statusCode === 301 && r.headers.location.value === exp.redirect; }
  else { got = (r.uri === uri ? 'pasa ' : 'reescribe → ') + r.uri; ok = exp.uri ? r.uri === exp.uri : r.uri === exp.pass; }
  if (!ok) bad++;
  console.log((ok ? 'OK   ' : 'FALLA') + '  ' + host.padEnd(17) + uri.padEnd(26) + got);
}
console.log(bad ? `\n${bad} caso(s) fallaron` : '\nTodos los casos pasan (' + cases.length + ')');
process.exit(bad ? 1 : 0);

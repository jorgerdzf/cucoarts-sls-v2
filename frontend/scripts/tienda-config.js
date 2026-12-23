/* Conecta la web estática de la tienda (build/tienda) con su API. Corre después del build.
 * Sin REACT_APP_TIENDA_API_KEY no hace nada: la tienda queda sin carrito ni pagos.
 * Esta llave viaja al navegador (solo mide cuota, como REACT_APP_API_KEY). Las llaves de Stripe nunca van aquí. */
const fs = require('fs');
const path = require('path');

const FRONT = path.join(__dirname, '..');

function leerEnv(archivo) {
  if (!fs.existsSync(archivo)) return {};
  return Object.fromEntries(fs.readFileSync(archivo, 'utf8').split(/\r?\n/)
    .map((l) => /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l)).filter(Boolean)
    .map(([, k, v]) => [k, v.replace(/^(["'])(.*)\1$/, '$2')]));
}

function conectar(html, env) {
  const base = env.REACT_APP_API_ENDPOINT, llave = env.REACT_APP_TIENDA_API_KEY;
  if (!base || !llave) return null;
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const out = html.replace('<head>', () => `<head>\n<script>window.TIENDA_API=${js(`${base.replace(/\/+$/, '')}/tienda`)};window.TIENDA_KEY=${js(llave)}</script>`);
  /* con REACT_APP_TIENDA_CATALOGO=panel la tienda lee el catálogo que sube el panel; si aún no existe, el del sitio */
  if (env.REACT_APP_TIENDA_CATALOGO !== 'panel') return out;
  return out.replace('<script src="datos.js"></script>', () => `<script src="/fotos/catalogo/datos.js"></script>\n<script>window.CUCO||document.write('<script src="datos.js"><\\/script>')</script>`);
}

if (require.main === module) {
  const index = path.join(FRONT, 'build', 'tienda', 'index.html');
  const env = { ...leerEnv(path.join(FRONT, '.env')), ...leerEnv(path.join(FRONT, '.env.production')), ...process.env };
  const nuevo = fs.existsSync(index) ? conectar(fs.readFileSync(index, 'utf8'), env) : null;
  if (nuevo) fs.writeFileSync(index, nuevo);
  console.log(nuevo ? 'Tienda conectada a su API.' : 'Tienda sin conectar (falta REACT_APP_TIENDA_API_KEY o la carpeta).');
}

module.exports = { conectar, leerEnv };

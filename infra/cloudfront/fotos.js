/* Fotos propias de la tienda: bucket privado aparte y ruta /fotos/* en la distribución de cucoarts.com.
   En el mismo bucket quedan lo que sube el panel de catálogo: fotos/catalogo/datos.js (público), tienda/obra/*.html
   y en/tienda/obra/*.html
   (páginas por obra, rutas /tienda/obra/* y /en/tienda/obra/*) y catalogo/ (privado: sin ruta en CloudFront; lo lee el servidor).
   (No van en el bucket del sitio: cada publicación borra lo que no está en el build.)
   Uso:
     node infra/cloudfront/fotos.js crear               Bucket privado, control de acceso (OAC) y permiso solo para CloudFront.
     node infra/cloudfront/fotos.js subir <carpeta>     Sube web/, zoom/, w360/, w540/, w800/ y correo/ bajo fotos/v1/ y cuenta.
     node infra/cloudfront/fotos.js nuevas <panel_datos> [--subir]
                                                        Fotos de obras publicadas en el panel de catálogo. Sin --subir solo
                                                        las lista y no llama a AWS. Con --subir las agrega sin sobrescribir.
                                                        Va ANTES de publicar la tienda que las usa.
     node infra/cloudfront/fotos.js activar             Respalda la distribución y agrega la ruta /fotos/*.
     node infra/cloudfront/fotos.js probar [carpeta]    Solo lee: pide fotos de cada tamaño y revisa que el sitio siga bien.
     node infra/cloudfront/fotos.js regresar            Respalda y quita SOLO la ruta /fotos/*. El bucket se queda.
   Se puede repetir cualquier paso. Requiere el perfil de AWS "cucoarts". */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const AWS = process.env.AWS_BIN || 'aws';
const PROFILE = 'cucoarts';
const REGION = 'us-east-2';
const DIST = 'E3G9CP7MGP91LC';
const BUCKET = 'cucoarts-tienda-fotos';
const OAC = 'cucoarts-tienda-fotos';
const ORIGEN = 's3-cucoarts-tienda-fotos';
const RUTA = '/fotos/*';
const RUTAS = [RUTA, '/tienda/obra/*', '/en/tienda/obra/*']; // todas salen del mismo bucket
const POLITICA_CACHE = '658327ea-f89d-4fab-a63d-7e88639e58f6'; // administrada por AWS: CachingOptimized
const CACHE = 'public, max-age=31536000, immutable';
const CARPETAS = { w360: 'webp', w540: 'webp', w800: 'webp', web: 'webp', zoom: 'webp', correo: 'jpg' };
const RESPALDOS = path.resolve(__dirname, '../../../respaldos');
const NOMBRES = () => [...new Set(Object.values(require('../../backend/lambda/tienda/fotos.json')))];

/* ---------- cambios a la configuración (sin AWS, para poder probarlos) ---------- */
const lista = (items) => (items.length ? { Quantity: items.length, Items: items } : { Quantity: 0 });
const copia = (o) => JSON.parse(JSON.stringify(o));

function poner(actual, oacId) {
  const cfg = copia(actual);
  const origen = {
    Id: ORIGEN, DomainName: `${BUCKET}.s3.${REGION}.amazonaws.com`, OriginPath: '', CustomHeaders: { Quantity: 0 },
    S3OriginConfig: { OriginAccessIdentity: '' }, OriginAccessControlId: oacId,
    ConnectionAttempts: 3, ConnectionTimeout: 10, OriginShield: { Enabled: false },
  };
  const ruta = {
    PathPattern: RUTA, TargetOriginId: ORIGEN, ViewerProtocolPolicy: 'redirect-to-https',
    TrustedSigners: { Enabled: false, Quantity: 0 }, TrustedKeyGroups: { Enabled: false, Quantity: 0 },
    AllowedMethods: { Quantity: 2, Items: ['HEAD', 'GET'], CachedMethods: { Quantity: 2, Items: ['HEAD', 'GET'] } },
    SmoothStreaming: false, Compress: true, LambdaFunctionAssociations: { Quantity: 0 }, FunctionAssociations: { Quantity: 0 },
    FieldLevelEncryptionId: '', CachePolicyId: POLITICA_CACHE,
  };
  cfg.Origins = lista([...cfg.Origins.Items.filter((o) => o.Id !== ORIGEN), origen]);
  cfg.CacheBehaviors = lista([...RUTAS.map((p) => ({ ...copia(ruta), PathPattern: p })), ...(cfg.CacheBehaviors.Items || []).filter((b) => !RUTAS.includes(b.PathPattern))]);
  return cfg;
}

function quitar(actual) {
  const cfg = copia(actual);
  cfg.CacheBehaviors = lista((cfg.CacheBehaviors.Items || []).filter((b) => !RUTAS.includes(b.PathPattern)));
  cfg.Origins = lista(cfg.Origins.Items.filter((o) => o.Id !== ORIGEN));
  return cfg;
}

/* Para apply.js: restaurar un respaldo anterior a las fotos no debe borrar la ruta /fotos/* que ya esté puesta. */
function conservarFotos(guardada, actual) {
  const rutas = (actual.CacheBehaviors.Items || []).filter((b) => RUTAS.includes(b.PathPattern));
  if (!rutas.length) return guardada;
  const origenes = actual.Origins.Items.filter((o) => rutas.some((r) => r.TargetOriginId === o.Id));
  const cfg = copia(guardada);
  cfg.Origins = lista([...cfg.Origins.Items.filter((o) => !origenes.some((n) => n.Id === o.Id)), ...origenes]);
  cfg.CacheBehaviors = lista([...rutas, ...(cfg.CacheBehaviors.Items || []).filter((b) => !rutas.some((r) => r.PathPattern === b.PathPattern))]);
  return cfg;
}

/* ---------- AWS ---------- */
const correr = (args, opciones = {}) => execFileSync(AWS, [...args, '--profile', PROFILE, '--region', REGION], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...opciones });
const aws = (args) => { const s = correr([...args, '--output', 'json']); return s.trim() ? JSON.parse(s) : {}; };
const tmp = (nombre, datos) => { const p = path.join(os.tmpdir(), nombre); fs.writeFileSync(p, JSON.stringify(datos)); return 'file://' + p.replace(/\\/g, '/'); };

const existeBucket = () => {
  try { correr(['s3api', 'head-bucket', '--bucket', BUCKET]); return true; }
  catch (e) {
    if (/\(404\)|Not Found/.test(e.stderr || '')) return false;
    throw e; // 403 = el nombre es de otra cuenta, o faltan permisos
  }
};
const buscarOAC = () => ((aws(['cloudfront', 'list-origin-access-controls']).OriginAccessControlList || {}).Items || []).find((o) => o.Name === OAC);
const leerDist = () => aws(['cloudfront', 'get-distribution-config', '--id', DIST]);

function respaldar(actual) {
  fs.mkdirSync(RESPALDOS, { recursive: true });
  const p = path.join(RESPALDOS, `cloudfront-${DIST}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(p, JSON.stringify(actual, null, 2));
  console.log('Respaldo de la distribución:', p);
}

function guardarDist(actual, cfg) {
  respaldar(actual);
  aws(['cloudfront', 'update-distribution', '--id', DIST, '--if-match', actual.ETag, '--distribution-config', tmp('cf-fotos-dist.json', cfg)]);
  console.log('Distribución actualizada. Esperando a que se propague (5 a 15 minutos)...');
  correr(['cloudfront', 'wait', 'distribution-deployed', '--id', DIST]);
  aws(['cloudfront', 'create-invalidation', '--distribution-id', DIST, '--paths', ...RUTAS]);
  console.log('Propagada y caché de ' + RUTAS.join(' y ') + ' limpiada.');
}

/* lo que hay en el bucket: llave -> tamaño */
function enBucket() {
  const r = aws(['s3api', 'list-objects-v2', '--bucket', BUCKET, '--prefix', 'fotos/v1/', '--query', '{c: Contents[].[Key, Size]}']);
  return new Map(r.c || []);
}
const esperadas = () => NOMBRES().flatMap((n) => Object.entries(CARPETAS).map(([c, ext]) => ({ c, archivo: `${n}.${ext}`, llave: `fotos/v1/${c}/${n}.${ext}` })));

function crear() {
  const arn = aws(['cloudfront', 'get-distribution', '--id', DIST]).Distribution.ARN;
  if (existeBucket()) console.log('El bucket ya existe:', BUCKET);
  else {
    aws(['s3api', 'create-bucket', '--bucket', BUCKET, '--create-bucket-configuration', `LocationConstraint=${REGION}`]);
    console.log('Bucket creado:', BUCKET);
  }
  aws(['s3api', 'put-public-access-block', '--bucket', BUCKET, '--public-access-block-configuration', 'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true']);
  console.log('Acceso público bloqueado.');
  let oac = buscarOAC();
  if (!oac) {
    aws(['cloudfront', 'create-origin-access-control', '--origin-access-control-config',
      tmp('cf-fotos-oac.json', { Name: OAC, Description: 'Fotos de la tienda', SigningProtocol: 'sigv4', SigningBehavior: 'always', OriginAccessControlOriginType: 's3' })]);
    oac = buscarOAC();
    console.log('Control de acceso (OAC) creado.');
  } else console.log('El control de acceso (OAC) ya existe.');
  aws(['s3api', 'put-bucket-policy', '--bucket', BUCKET, '--policy', tmp('cf-fotos-politica.json', {
    Version: '2012-10-17',
    Statement: [{ Sid: 'SoloCloudFront', Effect: 'Allow', Principal: { Service: 'cloudfront.amazonaws.com' }, Action: 's3:GetObject',
      Resource: [`arn:aws:s3:::${BUCKET}/fotos/*`, `arn:aws:s3:::${BUCKET}/tienda/obra/*`, `arn:aws:s3:::${BUCKET}/en/tienda/obra/*`], Condition: { StringEquals: { 'AWS:SourceArn': arn } } }],
  })]);
  console.log('Permiso de lectura: solo la distribución', DIST);
  console.log('LISTO crear. El sitio no cambió.');
}

function subir(carpeta) {
  if (!carpeta) throw new Error('Falta la carpeta de las fotos.');
  const todas = esperadas();
  const faltan = todas.filter((f) => !fs.existsSync(path.join(carpeta, f.c, f.archivo)));
  if (faltan.length) throw new Error(`Faltan ${faltan.length} archivos en la carpeta (ej. ${faltan[0].c}/${faltan[0].archivo}). No se subió nada.`);
  if (!existeBucket()) throw new Error('El bucket no existe: primero "crear".');
  for (const [c, ext] of Object.entries(CARPETAS)) {
    console.log(`Subiendo ${c}...`);
    correr(['s3', 'sync', path.join(carpeta, c), `s3://${BUCKET}/fotos/v1/${c}`, '--exclude', '*', '--include', `*.${ext}`,
      '--content-type', ext === 'jpg' ? 'image/jpeg' : 'image/webp', '--cache-control', CACHE, '--only-show-errors'], { stdio: 'inherit' });
  }
  const hay = enBucket();
  const mal = todas.filter((f) => hay.get(f.llave) !== fs.statSync(path.join(carpeta, f.c, f.archivo)).size);
  if (mal.length) throw new Error(`${mal.length} archivos no quedaron completos (ej. ${mal[0].llave}). Vuelve a correr "subir".`);
  console.log(`LISTO subir: ${todas.length} de ${todas.length} fotos en el bucket, con el tamaño correcto.`);
}

/* Fotos subidas en el panel (nombre «n-…») que usa alguna obra ya publicada ahí. No van en fotos.json. */
function delPanel(panelDatos) {
  const datos = require('../../backend/lambda/tienda/catalogo_panel').leerDatos(fs.readFileSync(path.join(panelDatos, 'datos.js'), 'utf8'));
  const nombres = [...new Set(datos.obras.flatMap((o) => o.imgs.map((i) => (i.u.match(/^\/fotos\/v1\/web\/(n-[0-9a-f]+)\.webp$/) || [])[1])).filter(Boolean))];
  return nombres.flatMap((n) => Object.entries(CARPETAS).map(([c, ext]) => ({ archivo: path.join(panelDatos, 'fotos', c, `${n}.${ext}`), llave: `fotos/v1/${c}/${n}.${ext}`, ext })));
}

function nuevas(panelDatos, subirlas) {
  if (!panelDatos) throw new Error('Falta la carpeta de datos del panel (panel_datos).');
  const todas = delPanel(panelDatos);
  const faltan = todas.filter((f) => !fs.existsSync(f.archivo));
  if (faltan.length) throw new Error(`Faltan ${faltan.length} archivos (ej. ${faltan[0].archivo}). No se subió nada.`);
  const mb = todas.reduce((s, f) => s + fs.statSync(f.archivo).size, 0) / 1e6;
  console.log(`${todas.length} archivos (${todas.length / 6} fotos), ${mb.toFixed(1)} MB, a s3://${BUCKET}/fotos/v1/`);
  if (!subirlas) { todas.forEach((f) => console.log('  ' + f.llave)); return console.log('Solo lista: no se tocó AWS. Para subirlas agrega --subir.'); }
  if (!existeBucket()) throw new Error('El bucket no existe: primero "crear".');
  const hay = enBucket();
  for (const f of todas.filter((x) => !hay.has(x.llave))) {
    correr(['s3api', 'put-object', '--bucket', BUCKET, '--key', f.llave, '--body', f.archivo, '--if-none-match', '*',
      '--content-type', f.ext === 'jpg' ? 'image/jpeg' : 'image/webp', '--cache-control', CACHE]);
  }
  const despues = enBucket();
  const mal = todas.filter((f) => despues.get(f.llave) !== fs.statSync(f.archivo).size);
  if (mal.length) throw new Error(`${mal.length} archivos no quedaron completos (ej. ${mal[0].llave}).`);
  console.log(`LISTO nuevas: ${todas.length} de ${todas.length} en el bucket.`);
}

function activar() {
  if (!existeBucket()) throw new Error('El bucket no existe: primero "crear".');
  const oac = buscarOAC();
  if (!oac) throw new Error('No existe el control de acceso: primero "crear".');
  const hay = enBucket();
  const faltan = esperadas().filter((f) => !hay.has(f.llave)).length;
  if (faltan) throw new Error(`Faltan ${faltan} fotos en el bucket: primero "subir".`);
  const actual = leerDist();
  const puestas = (actual.DistributionConfig.CacheBehaviors.Items || []).filter((b) => RUTAS.includes(b.PathPattern));
  if (puestas.some((b) => b.TargetOriginId !== ORIGEN)) throw new Error('Ya existe una de esas rutas apuntando a otro origen. No se toca.');
  if (puestas.length === RUTAS.length) console.log('LISTO activar: las rutas ' + RUTAS.join(' y ') + ' ya estaban puestas. Sin cambios.');
  else {
    guardarDist(actual, poner(actual.DistributionConfig, oac.Id));
    console.log('LISTO activar.');
  }
}

async function probar(carpeta) {
  const nombres = NOMBRES();
  let fallas = 0;
  const revisar = async (url, espera, extra = () => true) => {
    const r = await fetch(url);
    const cuerpo = Buffer.from(await r.arrayBuffer());
    const ok = r.status === espera && extra(r, cuerpo);
    if (!ok) fallas++;
    console.log(ok ? 'bien ' : 'MAL  ', r.status, url);
  };
  for (const n of [nombres[0], nombres[Math.floor(nombres.length / 2)], nombres[nombres.length - 1]]) {
    for (const [c, ext] of Object.entries(CARPETAS)) {
      await revisar(`https://cucoarts.com/fotos/v1/${c}/${n}.${ext}`, 200, (r, b) => r.headers.get('content-type') === (ext === 'jpg' ? 'image/jpeg' : 'image/webp')
        && r.headers.get('cache-control') === CACHE && (!carpeta || b.length === fs.statSync(path.join(carpeta, c, `${n}.${ext}`)).size));
    }
  }
  await revisar(`https://${BUCKET}.s3.${REGION}.amazonaws.com/fotos/v1/w360/${nombres[0]}.webp`, 403);
  for (const u of ['/', '/mty', '/tienda/index.html']) await revisar('https://cucoarts.com' + u, 200);
  if (fallas) throw new Error(`${fallas} comprobaciones fallaron.`);
  console.log('LISTO probar: todo bien.');
}

function regresar() {
  const actual = leerDist();
  if (!(actual.DistributionConfig.CacheBehaviors.Items || []).some((b) => RUTAS.includes(b.PathPattern))) return console.log('No hay rutas de la tienda. Sin cambios.');
  console.log('AVISO: si la tienda publicada ya usa /fotos, se quedará sin fotos. Publica antes la versión anterior.');
  guardarDist(actual, quitar(actual.DistributionConfig));
  console.log('LISTO regresar. El bucket se conserva.');
}

module.exports = { poner, quitar, conservarFotos, delPanel };

if (require.main === module) {
  const [modo, arg] = process.argv.slice(2);
  const pasos = { crear, subir: () => subir(arg), nuevas: () => nuevas(arg, process.argv.includes('--subir')), activar, probar: () => probar(arg), regresar };
  if (!pasos[modo]) { console.log('Uso: node infra/cloudfront/fotos.js crear | subir <carpeta> | nuevas <panel_datos> [--subir] | activar | probar [carpeta] | regresar'); process.exit(1); }
  Promise.resolve().then(pasos[modo]).catch((e) => { console.error('ERROR:', String(e.stderr || e.message).trim()); process.exit(1); });
}

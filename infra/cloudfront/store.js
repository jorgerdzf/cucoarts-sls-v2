/* Mudanza de store.cucoarts.com (Shopify) a la tienda propia, con la MISMA distribución y el MISMO certificado
   (ya cubre *.cucoarts.com: no se pide ni se cambia ninguno). El DNS se cambia a mano en Wix.
   Uso (desde la raíz del repo, con NODE_OPTIONS vacío). Sin --si, preparar y regresar solo dicen lo que harían.
     node infra/cloudfront/store.js revisar            Solo lectura: DNS, certificado, alias, función y tienda.
     node infra/cloudfront/store.js preparar [--si]    Publica la regla de store y agrega el nombre a CloudFront.
                                                       No mueve visitas: el DNS sigue en Shopify.
     node infra/cloudfront/store.js probar             Prueba las redirecciones contra CloudFront antes o después del DNS.
     node infra/cloudfront/store.js activar            No escribe: confirma requisitos y dice qué poner en Wix.
     node infra/cloudfront/store.js regresar [--si]    Dice cómo volver a Shopify. Con --si quita el nombre de CloudFront,
                                                       solo cuando el DNS ya no apunta a CloudFront. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const dns = require('dns');
const https = require('https');
const { execFileSync } = require('child_process');

const AWS = process.env.AWS_BIN || 'C:\\Program Files\\Amazon\\AWSCLIV2\\aws.exe';
const PROFILE = 'cucoarts';
const DIST = 'E3G9CP7MGP91LC';
const FN = 'cucoarts-viewer-request';
const STORE = 'store.cucoarts.com';
const SHOPIFY = 'pwhgiu-1y.myshopify.com';
const VALIDACION = '_c0e47e769f8cca906f6e2b3cf14c995c.cucoarts.com';
const CODE = path.join(__dirname, 'viewer-request.js');
const BACKUPS = 'G:\\Dev\\respaldos';
const SI = process.argv.includes('--si');

const aws = (args) => {
  const out = execFileSync(AWS, [...args, '--profile', PROFILE, '--region', 'us-east-1', '--output', 'json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return out.trim() ? JSON.parse(out) : {};
};
const tmp = (name, data) => { const p = path.join(os.tmpdir(), name); fs.writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data)); return p.replace(/\\/g, '/'); };
const alto = (msg) => { console.error('ALTO: ' + msg); process.exit(1); };

// Lo que queda al quitar los bloques de store: debe ser igual a lo publicado, para no subir de paso otro cambio del sitio.
const sinStore = (code) => code.replace(/\r\n/g, '\n').replace(/^[ \t]*\/\/ --- store:inicio[\s\S]*?\/\/ --- store:fin\n\n?/gm, '').trim();

const resolver = new dns.promises.Resolver();
resolver.setServers(['8.8.8.8', '1.1.1.1']);
const cname = async (n) => { try { return (await resolver.resolveCname(n))[0].replace(/\.$/, '').toLowerCase(); } catch { return ''; } };

const get = (url, opciones = {}) => new Promise((ok, mal) => {
  const req = https.get(url, opciones, (res) => { let cuerpo = ''; res.on('data', (d) => { cuerpo += d; }); res.on('end', () => ok({ estado: res.statusCode, a: res.headers.location || '', cuerpo })); });
  req.on('error', mal);
  req.setTimeout(15000, () => req.destroy(new Error('sin respuesta')));
});

function codigoEnVivo() {
  const p = path.join(os.tmpdir(), 'cf-live.js');
  aws(['cloudfront', 'get-function', '--name', FN, '--stage', 'LIVE', p]);
  return fs.readFileSync(p, 'utf8');
}

async function estado() {
  const dist = aws(['cloudfront', 'get-distribution', '--id', DIST]).Distribution;
  const cfg = dist.DistributionConfig;
  const cert = aws(['acm', 'describe-certificate', '--certificate-arn', cfg.ViewerCertificate.ACMCertificateArn]).Certificate;
  const live = codigoEnVivo();
  const tienda = await get('https://cucoarts.com/tienda/index.html');
  return {
    dominio: dist.DomainName,
    despliegue: dist.Status,
    alias: cfg.Aliases.Items.includes(STORE),
    certificado: cert.Status === 'ISSUED' && cert.SubjectAlternativeNames.some((n) => n === STORE || n === '*.cucoarts.com'),
    vence: cert.NotAfter,
    validacion: (await cname(VALIDACION)).endsWith('.acm-validations.aws'),
    regla: live.replace(/\r\n/g, '\n').trim() === fs.readFileSync(CODE, 'utf8').replace(/\r\n/g, '\n').trim(),
    dns: await cname(STORE),
    enVenta: tienda.estado === 200 && !/name="robots" content="noindex/.test(tienda.cuerpo),
  };
}

function mostrar(e) {
  const linea = (ok, texto) => console.log((ok ? '  OK    ' : '  FALTA ') + texto);
  console.log('DNS de ' + STORE + ' → ' + (e.dns || '(sin CNAME)') + '   CloudFront: ' + e.dominio + ' (' + e.despliegue + ')');
  linea(e.certificado, 'certificado en uso cubre ' + STORE + ' (vence ' + e.vence + ')');
  linea(e.validacion, 'CNAME de renovación del certificado presente en el DNS (no borrarlo nunca)');
  linea(e.regla, 'función publicada igual a la del repo');
  linea(e.alias, 'CloudFront acepta el nombre ' + STORE);
  linea(e.enVenta, 'tienda nueva en modo real (portada sin noindex)');
}

function guardarDistribucion() {
  const cur = aws(['cloudfront', 'get-distribution-config', '--id', DIST]);
  fs.mkdirSync(BACKUPS, { recursive: true });
  const p = path.join(BACKUPS, `cloudfront-${DIST}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(p, JSON.stringify(cur, null, 2));
  console.log('Respaldo de la distribución:', p);
  return cur;
}

// Solo cambia la lista de nombres; certificado, orígenes, rutas y función quedan como están.
function ponerAlias(cur, items) {
  const cfg = { ...cur.DistributionConfig, Aliases: { Quantity: items.length, Items: items } };
  aws(['cloudfront', 'update-distribution', '--id', DIST, '--if-match', cur.ETag, '--distribution-config', 'file://' + tmp('cf-dist.json', cfg)]);
}

async function preparar() {
  const e = await estado();
  mostrar(e);
  if (!e.certificado) alto('el certificado en uso no cubre ' + STORE + '.');
  const repo = fs.readFileSync(CODE, 'utf8');
  if (!e.regla && sinStore(codigoEnVivo()) !== sinStore(repo)) {
    alto('la función publicada difiere del repo en algo más que la regla de store. Actualiza el repo desde origin/main antes.');
  }
  execFileSync(process.execPath, [path.join(__dirname, 'test-local.js')], { stdio: 'ignore' });
  if (!SI) { console.log('\nSimulación. Con --si: ' + (e.regla ? '' : 'publica la función; ') + (e.alias ? 'el nombre ya está agregado.' : 'agrega ' + STORE + ' a CloudFront.')); return; }
  if (!e.regla) {
    const d = aws(['cloudfront', 'describe-function', '--name', FN, '--stage', 'DEVELOPMENT']);
    const u = aws(['cloudfront', 'update-function', '--name', FN, '--if-match', d.ETag, '--function-config', JSON.stringify(d.FunctionSummary.FunctionConfig), '--function-code', 'fileb://' + CODE.replace(/\\/g, '/')]);
    for (const [host, uri] of [[STORE, '/products/florecer-mx-original-painting'], ['cucoarts.com', '/mty']]) {
      const ev = { version: '1.0', context: { eventType: 'viewer-request' }, viewer: { ip: '1.2.3.4' }, request: { method: 'GET', uri, querystring: {}, headers: { host: { value: host } }, cookies: {} } };
      const r = aws(['cloudfront', 'test-function', '--name', FN, '--if-match', u.ETag, '--stage', 'DEVELOPMENT', '--event-object', 'fileb://' + tmp('cf-event.json', ev)]).TestResult;
      if (r.FunctionErrorMessage) alto('la función falla en la nube: ' + r.FunctionErrorMessage + ' (no se publicó).');
      console.log('  prueba en la nube', host + uri, r.FunctionOutput.slice(0, 160));
    }
    const respaldo = path.join(BACKUPS, `funcion-${FN}-${Date.now()}.js`);
    fs.mkdirSync(BACKUPS, { recursive: true });
    fs.writeFileSync(respaldo, codigoEnVivo());
    console.log('Respaldo de la función publicada:', respaldo);
    aws(['cloudfront', 'publish-function', '--name', FN, '--if-match', u.ETag]);
    console.log('Función publicada.');
  }
  if (!e.alias) {
    const cur = guardarDistribucion();
    ponerAlias(cur, [...cur.DistributionConfig.Aliases.Items, STORE]);
    console.log('Nombre agregado. Espera unos minutos (estado Deployed) y corre: node infra/cloudfront/store.js probar');
  }
}

async function probar() {
  const dominio = aws(['cloudfront', 'get-distribution', '--id', DIST]).Distribution.DomainName;
  const ip = (await resolver.resolve4(dominio))[0];
  // conecta a CloudFront pidiendo el certificado de store, sin depender de a dónde apunte el DNS
  const lookup = (h, o, cb) => (o && o.all ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4));
  let mal = 0;
  for (const ruta of ['/', '/products/florecer-mx-original-painting?gclid=prueba', '/collections/lindara', '/policies/shipping-policy', '/pages/contact']) {
    const r = await get('https://' + STORE + ruta, { lookup, agent: false });
    const destino = r.a ? await get(r.a.split('#')[0]) : { estado: 0 };
    const ok = r.estado === 301 && destino.estado === 200;
    if (!ok) mal++;
    console.log((ok ? '  OK    ' : '  FALLA ') + ruta + ' → ' + r.estado + ' ' + r.a + ' (destino ' + destino.estado + ')');
  }
  if (mal) process.exit(1);
}

async function activar() {
  const e = await estado();
  mostrar(e);
  if (e.dns === e.dominio.toLowerCase()) { console.log('\nEl DNS ya apunta a CloudFront.'); return probar(); }
  if (!(e.certificado && e.validacion && e.regla && e.alias && e.despliegue === 'Deployed' && e.enVenta)) alto('falta lo marcado arriba. No cambies el DNS todavía.');
  await probar();
  console.log(`\nEn Wix (Dominios → cucoarts.com → Registros DNS), edita SOLO el CNAME "store":\n  antes:   ${SHOPIFY}\n  después: ${e.dominio}\nNo toques MX, TXT (SPF, DKIM, DMARC, Google), "www", la raíz ni el CNAME _c0e47e...`);
}

async function regresar() {
  const e = await estado();
  console.log(`Para volver a Shopify: en Wix pon el CNAME "store" = ${SHOPIFY} y en Shopify reconecta el dominio como principal.`);
  console.log('DNS actual: ' + (e.dns || '(sin CNAME)') + '. El nombre en CloudFront puede quedarse: no estorba.');
  if (!SI || !e.alias) return;
  if (e.dns !== SHOPIFY) alto('el DNS todavía no apunta a Shopify; quitar el nombre ahora dejaría la tienda sin respuesta.');
  console.log('Ojo: espera al menos 1 hora desde el cambio de DNS.');
  const cur = guardarDistribucion();
  ponerAlias(cur, cur.DistributionConfig.Aliases.Items.filter((a) => a !== STORE));
  console.log('Nombre quitado de CloudFront.');
}

const modos = { revisar: async () => mostrar(await estado()), preparar, probar, activar, regresar };
const modo = modos[process.argv[2]];
if (!modo) alto('uso: node infra/cloudfront/store.js revisar | preparar [--si] | probar | activar | regresar [--si]');
modo().catch((err) => alto(String(err.stderr || err.message || err)));

#!/usr/bin/env node
/* Publicación segura de cucoarts.com:  npm run deploy   (desde la raíz del repo)
   Pasos: guardia (HEAD == origin/main, sin cambios sin commit, un solo deploy a la vez) → build → check-seo →
   segunda guardia (por si alguien subió a main durante el build) → s3sync → invalidación de CloudFront →
   verificación en vivo (commit, bundle y h1). Aborta con código ≠ 0 en cualquier falla.
   Motivo: el 11-dic-2026 un deploy desde una base atrasada pisó la portada nueva (s3sync borra lo que no está en el build).
   Opciones:  --dry  (solo guardia + build + check-seo, no sube nada) */
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), https = require('https');
const DRY = process.argv.includes('--dry');
const ROOT = cp.execSync('git rev-parse --show-toplevel', { encoding: 'utf8' }).trim();
const FRONT = path.join(ROOT, 'frontend'), BUILD = path.join(FRONT, 'build');
const DIST = 'E3G9CP7MGP91LC', BUCKET = 'cucoarts-sls-v2-deploy-assets', SITE = 'https://cucoarts.com';
const env = { ...process.env, AWS_PROFILE: process.env.AWS_PROFILE || 'cucoarts', NODE_OPTIONS: '--no-experimental-require-module', SLS_TELEMETRY_DISABLED: '1' };
const sh = (c, o = {}) => cp.execSync(c, { encoding: 'utf8', cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], ...o }).trim();
const run = (c, cwd) => cp.execSync(c, { cwd: cwd || ROOT, env, stdio: 'inherit' });
const step = m => console.log('\n▶ ' + m);
const fail = m => { console.error('\n✖ ' + m); release(); process.exit(1); };

// Un solo deploy a la vez en esta PC (candado con caducidad de 20 min).
const LOCK = path.join(os.tmpdir(), 'cucoarts-deploy.lock');
function acquire() {
  if (fs.existsSync(LOCK)) {
    const l = JSON.parse(fs.readFileSync(LOCK, 'utf8') || '{}');
    if (Date.now() - (l.t || 0) < 20 * 60 * 1000) { console.error(`✖ Ya hay un deploy en curso (${l.root}, desde ${new Date(l.t).toLocaleTimeString()}). Espera o borra ${LOCK} si quedó colgado.`); process.exit(1); }
  }
  fs.writeFileSync(LOCK, JSON.stringify({ t: Date.now(), root: ROOT, pid: process.pid }));
}
function release() { try { const l = JSON.parse(fs.readFileSync(LOCK, 'utf8')); if (l.pid === process.pid) fs.unlinkSync(LOCK); } catch (e) {} }

function guard(label) {
  try { sh('git fetch origin main'); } catch (e) { fail('No pude traer origin/main (¿sin red?). No se publica sin verificar.'); }
  const head = sh('git rev-parse HEAD'), om = sh('git rev-parse origin/main');
  if (head !== om) {
    const behind = sh('git rev-list --count HEAD..origin/main'), ahead = sh('git rev-list --count origin/main..HEAD');
    fail(`[${label}] HEAD (${head.slice(0, 7)}) no es origin/main (${om.slice(0, 7)}): ${behind} commits atrás, ${ahead} adelante. ` + (ahead === '0' ? 'Corre `git merge --ff-only origin/main`.' : 'Sube tus commits a main (git push origin HEAD:main) y repite.'));
  }
  const dirty = sh('git status --porcelain --untracked-files=no');
  if (dirty) fail(`[${label}] Hay cambios sin commit en archivos versionados:\n${dirty.split('\n').slice(0, 8).join('\n')}`);
  return head;
}
const get = u => new Promise((res, rej) => https.get(u + (u.includes('?') ? '&' : '?') + 'v=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => res({ code: r.statusCode, body: b })); }).on('error', rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  acquire();
  step('Guardia 1: ¿esto es exactamente origin/main?');
  const commit = guard('antes del build');
  console.log(`✔ ${ROOT} en origin/main (${commit.slice(0, 7)})`);

  step('Build del sitio');
  run('npm run build', FRONT);
  run('node scripts/check-seo.js', FRONT);
  const html = fs.readFileSync(path.join(BUILD, 'index.html'), 'utf8');
  const bundle = (html.match(/main\.[a-z0-9]+\.js/) || [])[0];
  const h1 = ((html.match(/<h1[^>]*>([^<]*)/) || [])[1] || '').trim();
  if (!bundle) fail('El build no generó un bundle main.*.js.');
  fs.writeFileSync(path.join(BUILD, 'version.json'), JSON.stringify({ commit, builtAt: new Date().toISOString() }));
  console.log(`✔ build ${bundle} · h1="${h1}" · commit ${commit.slice(0, 7)}`);
  if (DRY) { console.log('\n(--dry) No se subió nada.'); release(); return; }

  step('Guardia 2: ¿alguien subió a main durante el build?');
  guard('antes de subir');
  console.log('✔ sigue siendo origin/main');

  step('Subiendo a S3 (serverless s3sync)');
  run('npx serverless s3sync');

  step('Limpiando caché de CloudFront');
  const inv = sh(`aws cloudfront create-invalidation --distribution-id ${DIST} --paths "/*" --query Invalidation.Id --output text`);
  console.log('invalidación ' + inv);
  for (let i = 0; i < 24; i++) {
    const s = sh(`aws cloudfront get-invalidation --distribution-id ${DIST} --id ${inv} --query Invalidation.Status --output text`);
    if (s === 'Completed') break;
    await sleep(15000);
  }

  step('Verificación en vivo');
  const live = await get(SITE + '/');
  const lb = (live.body.match(/main\.[a-z0-9]+\.js/) || [])[0], lh = ((live.body.match(/<h1[^>]*>([^<]*)/) || [])[1] || '').trim();
  let lc = '?'; try { lc = JSON.parse((await get(SITE + '/version.json')).body).commit; } catch (e) {}
  let s3 = ''; try { s3 = sh(`aws s3api head-object --bucket ${BUCKET} --key index.html --query LastModified --output text`); } catch (e) {}
  console.log(`en vivo: ${live.code} · ${lb} · h1="${lh}" · commit ${String(lc).slice(0, 7)} · index.html en S3 ${s3}`);
  if (live.code !== 200) fail('cucoarts.com no responde 200.');
  if (lb !== bundle) fail(`El bundle en vivo (${lb}) no es el construido (${bundle}). ¿Otro deploy encima, o la caché aún no se limpia?`);
  if (lh !== h1) fail(`El h1 en vivo («${lh}») no coincide con el build («${h1}»).`);
  if (lc !== '?' && lc !== commit) fail(`version.json en vivo trae el commit ${lc}, no ${commit}.`);
  console.log(`\n✔ PUBLICADO ${commit.slice(0, 7)} en ${SITE}  (invalidación ${inv})`);
  release();
})().catch(e => fail(String(e && e.message || e)));
process.on('SIGINT', () => { release(); process.exit(130); });

'use strict';
// Prueba local sin AWS: node backend/lambda/requests/test.local.js
// Sustituye los clientes del SDK por simulaciones y revisa validación, URLs firmadas, guardado y correo.
const Module = require('module');
const assert = require('assert');

const sent = { ddb: [], ses: [], s3: [] };
const store = {};                                   // tabla simulada: id -> item
const fake = {
  '@aws-sdk/client-dynamodb': {
    DynamoDBClient: class { send(c) { if (c.kind === 'getitem') return { Item: store[c.Key.id.S] }; if (c.ConditionExpression && c.Item && store[c.Item.id.S]) { const e = new Error('condición'); e.name = 'ConditionalCheckFailedException'; throw e; } sent.ddb.push(c); if (c.Item) store[c.Item.id.S] = c.Item; return {}; } },
    PutItemCommand: class { constructor(i) { Object.assign(this, i); } },
    GetItemCommand: class { constructor(i) { Object.assign(this, i, { kind: 'getitem' }); } },
  },
  '@aws-sdk/client-s3': {
    S3Client: class { send(c) { sent.s3.push(c); if (c.kind === 'head') { if (c.Key.includes('missing')) throw new Error('404'); return { ContentLength: c.Key.includes('big') ? 9e6 : 1234, ContentType: 'application/pdf' }; }
      return { Body: (async function* () { yield Buffer.from('%PDF-fake'); })() }; } },
    HeadObjectCommand: class { constructor(i) { Object.assign(this, i, { kind: 'head' }); } },
    GetObjectCommand: class { constructor(i) { Object.assign(this, i, { kind: 'get' }); } },
  },
  '@aws-sdk/client-sesv2': { SESv2Client: class { send(c) { sent.ses.push(c); return {}; } }, SendEmailCommand: class { constructor(i) { Object.assign(this, i); } } },
};
const orig = Module.prototype.require;
Module.prototype.require = function (id) { return fake[id] || orig.apply(this, arguments); };

Object.assign(process.env, { REQUESTS_TABLE: 't', UPLOADS_BUCKET: 'bkt', NOTIFY_TO: 'to@x.mx', NOTIFY_FROM: 'from@x.mx', AWS_ACCESS_KEY_ID: 'AKIAEXAMPLE', AWS_SECRET_ACCESS_KEY: 'secret', AWS_SESSION_TOKEN: 'tok', AWS_REGION: 'us-east-2' });
const m = require('./index.js');
const ev = (b) => ({ body: JSON.stringify(b) });

(async () => {
  // URL firmada: estructura
  const u = m._test.presignPut({ bucket: 'bkt', key: 'uploads/abc/1-cv.pdf', contentType: 'application/pdf', now: new Date('2026-10-05T12:00:00Z') });
  assert(u.startsWith('https://bkt.s3.us-east-2.amazonaws.com/uploads/abc/1-cv.pdf?'));
  assert(/X-Amz-Date=20261005T120000Z/.test(u) && /X-Amz-SignedHeaders=content-type%3Bhost/.test(u) && /X-Amz-Signature=[0-9a-f]{64}$/.test(u) && /X-Amz-Security-Token=tok/.test(u));

  // upload-url
  let r = await m.uploadUrl(ev({ files: [{ name: 'Mi CV (final).pdf', size: 1000 }, { name: 'foto.JPG', size: 2e6 }] }));
  let b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200); assert.strictEqual(b.uploads.length, 2);
  assert(/^uploads\/[0-9a-f-]{36}\/1-Mi_CV_final_.pdf$/.test(b.uploads[0].key), b.uploads[0].key);
  r = await m.uploadUrl(ev({ files: [{ name: 'virus.exe', size: 10 }] })); assert.strictEqual(r.statusCode, 400);
  r = await m.uploadUrl(ev({ files: [{ name: 'a.pdf', size: 6e6 }] })); assert.strictEqual(JSON.parse(r.body).error, 'file_size');
  r = await m.uploadUrl(ev({ files: [{ name: 'a.pdf', size: 4e6 }, { name: 'b.pdf', size: 4e6 }] })); assert.strictEqual(JSON.parse(r.body).error, 'total_size');
  r = await m.uploadUrl(ev({ files: Array(5).fill({ name: 'a.pdf', size: 1 }) })); assert.strictEqual(JSON.parse(r.body).error, 'too_many_files');

  // solicitud de artista inválida
  r = await m.submit(ev({ type: 'sell', values: { nombre: '', correo: 'mal', ig: '', portafolio: '' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 400); assert.deepStrictEqual(b.fields.sort(), ['consent', 'correo', 'ig', 'nombre', 'opcion', 'portafolio'].sort());

  // bots
  r = await m.submit(ev({ type: 'sell', website: 'http://spam', values: {} })); assert.strictEqual(r.statusCode, 200); assert.strictEqual(sent.ddb.length, 0);

  // solicitud de artista válida con archivos (uno existe, uno falta, uno es muy grande, uno con llave falsa)
  const batch = '123e4567-e89b-12d3-a456-426614174000';
  r = await m.submit(ev({ type: 'sell', lang: 'es', summary: 'Hola\nresumen', website: '',
    values: { nombre: 'Ana\r\nBcc: x@y.z', correo: 'ana@correo.com', ig: '@ana', portafolio: 'https://drive/x', opcion: 'condonacion', colab: 'difusión', extras: 'CV', consent: 'on', novedades: 'on' },
    files: [{ key: `uploads/${batch}/1-cv.pdf` }, { key: `uploads/${batch}/2-missing.pdf` }, { key: `uploads/${batch}/3-big.pdf` }, { key: '../../etc/passwd' }] }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200, r.body); assert.strictEqual(b.emailed, true);
  assert.strictEqual(sent.ddb.length, 1);
  const item = sent.ddb[0].Item; assert.strictEqual(item.type.S, 'sell'); assert.strictEqual(JSON.parse(item.files.S).length, 1);
  assert.strictEqual(JSON.parse(item.values.S).nombre, 'Ana Bcc: x@y.z');          // sin saltos de línea: no hay inyección de cabeceras
  const raw = sent.ses[0].Content.Raw.Data.toString('utf8');
  assert(raw.includes('To: to@x.mx') && raw.includes('Reply-To: ana@correo.com') && /Content-Disposition: attachment; filename="cv.pdf"/.test(raw));
  assert(!/\r\nBcc:/.test(raw));
  const text = Buffer.from(raw.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString('utf8');
  assert(/Opción: Solicita condonación/.test(text) && /cv\.pdf/.test(text), text);

  // cotización
  r = await m.submit(ev({ type: 'quote', lang: 'en', summary: 'x', values: { nombre: 'Luis', tel: '81 1234 5678', tipo: 'mural', idea: 'gato' } }));
  assert.strictEqual(JSON.parse(r.body).ok, true);
  r = await m.submit(ev({ type: 'quote', values: { nombre: 'Luis', tel: '123' } })); assert.deepStrictEqual(JSON.parse(r.body).fields, ['tel']);
  // cotización de /rob
  r = await m.submit(ev({ type: 'rob', values: { nombre: 'Marca', tel: '81 1234 5678', servicio: 'inexistente' } })); assert.deepStrictEqual(JSON.parse(r.body).fields, ['servicio']);
  const antes = sent.ses.length;
  r = await m.submit(ev({ type: 'rob', lang: 'es', summary: 'Hola Rob, quiero cotizar: Cobertura de un evento\nLugar: MARCO', values: { servicio: 'evento', nombre: 'Marca MX', tel: '81 1234 5678', correo: 'hola@marca.mx', fecha: '2026-11-20', presupuesto: '$5,000 – $10,000', factura: 'Sí', idea: 'Inauguración', novedades: 'on' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200, r.body); assert.strictEqual(b.emailed, true); assert.strictEqual(sent.ses.length, antes + 1);
  const rawRob = sent.ses[antes].Content.Raw.Data.toString('utf8');
  assert(rawRob.includes('Reply-To: hola@marca.mx'));
  const subj = Buffer.from(rawRob.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/)[1], 'base64').toString('utf8'); assert.strictEqual(subj, 'Rob: Cobertura de un evento — Marca MX');
  const textRob = Buffer.from(rawRob.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString('utf8');
  assert(/Servicio: Cobertura de un evento/.test(textRob) && /cucoarts\.com\/rob/.test(textRob) && /Quiere recibir noticias: Sí/.test(textRob), textRob);
  // formulario de perfil creativo (/formulario?a=<artista>)
  r = await m.submit(ev({ type: 'perfil', values: { nombre: '', artista: 'Mal Slug', correo: 'mal' } }));
  assert.deepStrictEqual(JSON.parse(r.body).fields.sort(), ['artista', 'correo', 'nombre'].sort());
  r = await m.submit(ev({ type: 'perfil', values: { nombre: 'Raúl', artista: 'bluewave' } })); assert.deepStrictEqual(JSON.parse(r.body).fields, ['contacto']);
  const antesP = sent.ses.length, ddbP = sent.ddb.length;
  const largo = 'Respuesta larga. '.repeat(1500);                                    // ~25 KB: cabe en el resumen de perfil (40,000)
  r = await m.submit(ev({ type: 'perfil', lang: 'es', summary: largo, values: { nombre: 'Raúl Martínez', artista: 'bluewave', proyecto: 'Blue Wave · Live music', tel: '81 1234 5678', datos: '{"proyecto":{"nombre":"x"}}' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200, r.body); assert.strictEqual(b.emailed, true);
  assert.strictEqual(sent.ddb.length, ddbP + 1); assert.strictEqual(sent.ddb[ddbP].Item.type.S, 'perfil');
  assert.strictEqual(sent.ddb[ddbP].Item.summary.S.length, largo.trim().length);
  const rawP = sent.ses[antesP].Content.Raw.Data.toString('utf8');
  const subjP = Buffer.from(rawP.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/)[1], 'base64').toString('utf8'); assert.strictEqual(subjP, 'Perfil creativo: Blue Wave · Live music — Raúl Martínez');
  const textP = Buffer.from(rawP.split('Content-Transfer-Encoding: base64\r\n\r\n')[1].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString('utf8');
  assert(/NUEVAS RESPUESTAS \(cucoarts\.com\/formulario\)/.test(textP) && /WhatsApp: 81 1234 5678/.test(textP) && !/recibir noticias/.test(textP), textP.slice(0, 300));
  r = await m.submit({ body: 'no es json' }); assert.strictEqual(r.statusCode, 400);

  // borradores del formulario (guardar y retomar)
  const K = 'abcdefghijklmnopqrstuv1234';                                       // 26 caracteres
  r = await m.draftSave(ev({ k: 'corta', artista: 'bluewave', datos: '{}' })); assert.strictEqual(JSON.parse(r.body).error, 'token');
  r = await m.draftSave(ev({ k: K, artista: 'Mal Slug', datos: '{}' })); assert.strictEqual(JSON.parse(r.body).error, 'artista');
  r = await m.draftSave(ev({ k: K, artista: 'bluewave', datos: 'no json' })); assert.strictEqual(JSON.parse(r.body).error, 'datos');
  r = await m.draftSave(ev({ k: K, artista: 'bluewave', datos: JSON.stringify({ x: 'y'.repeat(100001) }) })); assert.strictEqual(r.statusCode, 413);
  const antesD = sent.ses.length;
  r = await m.draftSave(ev({ k: K, artista: 'bluewave', datos: JSON.stringify({ proyecto: { nombre: 'Blue Wave' }, _t: 1 }) }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200, r.body); assert(b.updatedAt);
  const dItem = store['draft-' + K]; assert.strictEqual(dItem.type.S, 'borrador');
  const dias = (Number(dItem.expira.N) - Date.now() / 1000) / 86400; assert(dias > 89.9 && dias <= 90.1, 'TTL 90 días: ' + dias);
  assert.strictEqual(sent.ses.length, antesD);                                   // guardar un borrador no manda correo
  r = await m.draftSave(ev({ k: K, artista: 'bluewave', datos: JSON.stringify({ proyecto: { nombre: 'Blue Wave Live' }, _t: 2 }) }));   // sobrescribe
  r = await m.draftLoad(ev({ k: K, artista: 'bluewave' })); b = JSON.parse(r.body);
  assert.strictEqual(r.statusCode, 200); assert.strictEqual(JSON.parse(b.datos).proyecto.nombre, 'Blue Wave Live'); assert.strictEqual(b.artista, 'bluewave');
  r = await m.draftLoad(ev({ k: K, artista: 'otro-artista' })); b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200); assert.strictEqual(b.found, false); assert(!b.datos);   // la clave no abre el borrador de otro formulario
  r = await m.draftLoad(ev({ k: 'zzzzzzzzzzzzzzzzzzzzzzzzzz', artista: 'bluewave' })); b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200); assert.strictEqual(b.ok, true); assert.strictEqual(b.found, false);   // sin borrador: 200, no error
  r = await m.draftLoad(ev({ k: '../../etc' })); assert.strictEqual(r.statusCode, 400);

  // encuesta de satisfacción: proyecto y permiso son obligatorios; nombre y contacto, no
  r = await m.submit(ev({ type: 'encuesta', values: { proyecto: 'otro', publicar: 'tal vez' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 400); assert.deepStrictEqual(b.fields.sort(), ['proyecto', 'publicar']);
  const antesE = sent.ses.length;
  r = await m.submit(ev({ type: 'encuesta', lang: 'es', summary: 'Facilidad: 5 | Nos encontró: Google', values: { proyecto: 'tienda', publicar: 'anonimo', pedido: '1002', datos: '{"facilidad":5}' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200, r.body); assert.strictEqual(b.emailed, true); assert.strictEqual(sent.ses.length, antesE + 1);
  const eItem = sent.ddb[sent.ddb.length - 1].Item; assert.strictEqual(eItem.type.S, 'encuesta'); assert.strictEqual(JSON.parse(eItem.values.S).publicar, 'anonimo');
  r = await m.submit(ev({ type: 'encuesta', values: { proyecto: 'encargo', publicar: 'no', correo: 'mal' } })); assert.deepStrictEqual(JSON.parse(r.body).fields, ['correo']);
  // boletín semanal de /mty: solo correo, consentimiento obligatorio, un registro por correo, sin SES
  r = await m.submit(ev({ type: 'boletin', lang: 'es', values: { correo: 'mal', consent: '' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 400); assert.deepStrictEqual(b.fields.sort(), ['consent', 'correo']);
  r = await m.submit(ev({ type: 'boletin', values: { correo: 'ana@correo.com' } })); assert.deepStrictEqual(JSON.parse(r.body).fields, ['consent']);
  const ddbB = sent.ddb.length, sesB = sent.ses.length;
  r = await m.submit(ev({ type: 'boletin', website: 'http://spam', values: { correo: 'bot@spam.com', consent: 'on' } })); assert.strictEqual(r.statusCode, 200); assert.strictEqual(sent.ddb.length, ddbB);   // señuelo de bots: no guarda
  r = await m.submit(ev({ type: 'boletin', lang: 'en', values: { correo: '  Ana.Lopez@Correo.COM ', consent: 'on', nombre: 'no se guarda', fuente: 'mty' } }));
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200, r.body); assert.deepStrictEqual(b, { ok: true });
  assert.strictEqual(sent.ddb.length, ddbB + 1); assert.strictEqual(sent.ses.length, sesB);                       // sin correo de aviso
  const bi = sent.ddb[ddbB].Item; assert.strictEqual(bi.type.S, 'boletin'); assert.strictEqual(bi.lang.S, 'en'); assert.strictEqual(bi.policyVersion.S, '2026-11-30');
  assert.deepStrictEqual(Object.keys(JSON.parse(bi.values.S)), ['correo']); assert.strictEqual(JSON.parse(bi.values.S).correo, 'ana.lopez@correo.com');
  assert(/^boletin-[0-9a-f]{64}$/.test(bi.id.S)); assert(!('summary' in bi) && !('files' in bi));
  const alta0 = bi.createdAt.S;
  r = await m.submit(ev({ type: 'boletin', lang: 'es', values: { correo: 'ANA.LOPEZ@correo.com', consent: 'on' } }));   // mismo correo (otra capitalización): no duplica ni cambia la fecha
  b = JSON.parse(r.body); assert.strictEqual(r.statusCode, 200); assert.deepStrictEqual(b, { ok: true });
  assert.strictEqual(sent.ddb.length, ddbB + 1); assert.strictEqual(store[bi.id.S].createdAt.S, alta0); assert.strictEqual(store[bi.id.S].lang.S, 'en');
  console.log('OK: todas las pruebas pasaron');
})().catch((e) => { console.error('FALLÓ:', e.message); process.exit(1); });

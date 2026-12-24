'use strict';

/* Correo con la marca. Solo tablas y estilos en línea: es lo que entienden Gmail, Outlook y el celular.
 * Todo texto que venga de fuera se escapa. Las imágenes viven junto a la tienda (urlBase + 'img/...'). */

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const carpeta = (urlBase) => String(urlBase || '').replace(/[^/]*$/, '');
const F = "font-family:'Neue Montreal','Helvetica Neue',Arial,sans-serif;";
const M = "font-family:'Courier Prime','Courier New',monospace;";

function plantilla({ urlBase, lang, titulo, saludo, parrafos = [], obras = [], cuentas = [], total, pasos, actual = 0, datos, boton, nota }) {
  const en = lang === 'en';
  const fila = (inner, estilo = '') => `<tr><td style="padding:0 28px;${estilo}">${inner}</td></tr>`;
  const p = (t) => fila(`<p style="${F}font-size:16px;line-height:1.5;color:#232322;margin:14px 0 0">${esc(t)}</p>`);
  const listaObras = obras.length ? fila(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;border-top:1px solid #d5d2d1">${obras.map((o) => `<tr>
<td width="88" style="padding:12px 14px 12px 0;border-bottom:1px solid #d5d2d1">${/^https:\/\//.test(o.img || '') ? `<img src="${esc(o.img + (o.img.includes('?') ? '&' : '?') + 'width=176')}" width="88" alt="" style="display:block;width:88px;height:auto;border-radius:6px">` : ''}</td>
<td style="padding:12px 0;border-bottom:1px solid #d5d2d1;${F}font-size:15px;color:#232322"><b>${esc(o.titulo)}</b><br><span style="color:#5d5956">${esc(o.artista)}</span>${o.detalle ? `<br><span style="${M}font-size:12px;color:#5d5956">${esc(o.detalle)}</span>` : ''}</td>
<td align="right" style="padding:12px 0;border-bottom:1px solid #d5d2d1;${M}font-size:14px;color:#232322;white-space:nowrap">${esc(o.precio)}</td></tr>`).join('')}</table>`) : '';
  const sumas = cuentas.length || total ? fila(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">${cuentas.map(([a, b]) => `<tr><td style="${F}font-size:14px;color:#5d5956;padding:4px 0">${esc(a)}</td><td align="right" style="${M}font-size:14px;color:#232322">${esc(b)}</td></tr>`).join('')}${total ? `<tr><td style="${F}font-size:17px;font-weight:bold;color:#232322;padding:10px 0 0">${esc(total[0])}</td><td align="right" style="${M}font-size:17px;font-weight:bold;color:#232322;padding:10px 0 0">${esc(total[1])}</td></tr>` : ''}</table>`) : '';
  const camino = pasos ? fila(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr>${pasos.map((t, i) => `<td align="center" valign="top" width="${Math.floor(100 / pasos.length)}%" style="border-top:4px solid ${i <= actual ? '#644DEF' : '#E2E0E0'};padding:8px 2px 0;${M}font-size:11px;line-height:1.3;color:${i <= actual ? '#232322' : '#8a8581'};${i === actual ? 'font-weight:bold' : ''}">${esc(t)}</td>`).join('')}</tr></table>`) : '';
  const caja = datos ? fila(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px"><tr><td bgcolor="#F5F1F1" style="border:2px dashed #644DEF;border-radius:10px;padding:16px 18px;${M}font-size:14px;line-height:1.9;color:#232322"><b style="${F}font-size:15px">${esc(datos.titulo)}</b><br>${datos.lineas.map(esc).join('<br>')}</td></tr></table>`) : '';
  const bot = boton ? fila(`<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto 0"><tr><td bgcolor="#232322" style="border-radius:999px"><a href="${esc(boton.url)}" style="display:inline-block;padding:15px 32px;${F}font-size:16px;font-weight:bold;color:#FFFFFF;text-decoration:none">${esc(boton.texto)}</a></td></tr></table><p style="${M}font-size:12px;color:#5d5956;text-align:center;margin:10px 0 0">${en ? 'This is your private link: don\'t share it.' : 'Es tu enlace privado: no lo compartas.'}</p>`) : '';
  return `<!doctype html><html lang="${en ? 'en' : 'es'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:#E2E0E0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#E2E0E0"><tr><td align="center" style="padding:20px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="max-width:600px;border-radius:14px;overflow:hidden">
<tr><td bgcolor="#644DEF" style="line-height:0"><img src="${esc(carpeta(urlBase))}img/correo-cabecera-v2.png" width="600" alt="CUCO ARTS" style="display:block;width:100%;max-width:600px;height:auto;color:#ffffff;${F}font-size:24px"></td></tr>
${fila(`<h1 style="${F}font-size:28px;line-height:1.15;color:#232322;margin:26px 0 0">${esc(titulo)}</h1>`)}
${saludo ? p(saludo) : ''}${parrafos.map(p).join('')}${camino}${caja}${listaObras}${sumas}${bot}
${nota ? fila(`<p style="${F}font-size:14px;color:#5d5956;margin:22px 0 0">${esc(nota)}</p>`) : ''}
${fila(`<p style="${F}font-size:13px;color:#5d5956;margin:26px 0 0;border-top:1px solid #d5d2d1;padding-top:16px">${en ? 'Questions? Reply to this email or write to' : '¿Dudas? Responde este correo o escribe a'} <a href="mailto:hello@cucoarts.com" style="color:#5539E0">hello@cucoarts.com</a><br>CUCO ARTS · ${en ? 'Exploring local culture through art' : 'Explorando la cultura local a través del arte'} · Monterrey</p>`, 'padding-bottom:26px')}
</table></td></tr></table></body></html>`;
}

module.exports = { plantilla, esc };

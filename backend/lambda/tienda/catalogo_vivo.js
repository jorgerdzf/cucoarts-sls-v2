'use strict';

/* El catálogo que cobra el servidor. El panel publica catalogo/catalogo.json en un bucket privado; las Lambdas lo
 * revisan como mucho cada TTL (con ETag: si no cambió, no se vuelve a bajar). Mientras no exista, vale el empaquetado.
 *   leer(etag) -> { texto, etag } | { igual: true } | null (no existe) ; lanza si no pudo saberlo */

const LLAVE = 'catalogo/catalogo.json';
const TTL_MS = 30000;

function valido(c) {
  const l = c && c.obras && Object.values(c.obras);
  return !!l && l.length > 0 && l.every((o) => o && o.h && o.pieza && Number.isInteger(o.precio) && o.precio > 0 && Number.isInteger(o.unidades) && o.unidades >= 0);
}

function crearCatalogoVivo({ base, leer, ahora = () => Date.now() }) {
  const catalogo = { ...base };
  let etag = null, visto = null;
  async function refrescar() {
    if (!leer || (visto !== null && ahora() - visto < TTL_MS)) return;
    try {
      const r = await leer(etag);
      if (r === null) { Object.assign(catalogo, base); etag = null; }
      else if (!r.igual) {
        const nuevo = JSON.parse(r.texto);
        if (!valido(nuevo)) throw new Error('catálogo publicado con datos inválidos');
        Object.assign(catalogo, nuevo); etag = r.etag;
      }
      visto = ahora();
    } catch (e) {
      if (visto === null) throw e;          // nunca se ha podido leer: no se adivina el precio
      console.error('catalogo', e.name);    // con una copia buena en memoria se sigue con ella
    }
  }
  return { catalogo, refrescar };
}

function leerS3(bucket, region) {
  const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
  const s3 = new S3Client({ region });
  return async (etag) => {
    try {
      const r = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: LLAVE, ...(etag ? { IfNoneMatch: etag } : {}) }));
      return { texto: await r.Body.transformToString(), etag: r.ETag };
    } catch (e) {
      if (e.$metadata && e.$metadata.httpStatusCode === 304) return { igual: true };
      if (e.name === 'NoSuchKey' || e.name === 'NoSuchBucket') return null;
      throw e;
    }
  };
}

module.exports = { LLAVE, TTL_MS, crearCatalogoVivo, leerS3, valido };

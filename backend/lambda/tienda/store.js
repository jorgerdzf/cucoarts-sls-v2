'use strict';

/* Almacenamiento de la tienda: una tabla (pk, sk) con transacciones condicionales. La lógica (dominio.js) solo usa estas
 * cuatro operaciones, así que corre igual en memoria/archivo (local y pruebas) y en DynamoDB.
 *
 *   get(pk, sk)            -> item | null
 *   query(pk)              -> [items]
 *   transact([op, ...])    -> { ok: true } | { ok: false, fallaron: [índices] }   (todo o nada)
 *       { put: item, si }                     item incluye pk y sk
 *       { update: { pk, sk }, set, add, si }
 *       { del: { pk, sk } }
 *       si: [[atributo, '=' | '>=', valor], ['pk', 'no_existe']]
 *   sumar(pk, sk, expira)  -> contador nuevo (con caducidad) */

const fs = require('fs');
const path = require('path');

const copia = (x) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));
const cumple = (item, [attr, op, val]) => {
  if (op === 'no_existe') return !item || item[attr] === undefined;
  if (!item || item[attr] === undefined) return false;
  if (op === '=') return item[attr] === val;
  if (op === '>=') return item[attr] >= val;
  throw new Error('condición ' + op);
};

class MemoryStore {
  constructor(archivo) {
    this.archivo = archivo || null;
    this.items = new Map();
    if (this.archivo && fs.existsSync(this.archivo)) for (const it of JSON.parse(fs.readFileSync(this.archivo, 'utf8'))) this.items.set(it.pk + '\n' + it.sk, it);
  }
  _guardar() {
    if (!this.archivo) return;
    fs.mkdirSync(path.dirname(this.archivo), { recursive: true });
    fs.writeFileSync(this.archivo + '.tmp', JSON.stringify([...this.items.values()]));
    fs.renameSync(this.archivo + '.tmp', this.archivo);
  }
  async get(pk, sk) { return copia(this.items.get(pk + '\n' + sk)); }
  async query(pk) { return [...this.items.values()].filter((i) => i.pk === pk).map(copia); }
  /* Sin ningún await entre revisar y escribir: en un solo proceso es atómico. */
  async transact(ops) {
    const clave = (op) => { const k = op.put || op.update || op.del; return k.pk + '\n' + k.sk; };
    if (new Set(ops.map(clave)).size !== ops.length) throw new Error('dos operaciones sobre el mismo item');
    const fallaron = ops.map((op, i) => ((op.si || []).every((c) => cumple(this.items.get(clave(op)), c)) ? null : i)).filter((i) => i !== null);
    if (fallaron.length) return { ok: false, fallaron };
    for (const op of ops) {
      const k = clave(op);
      if (op.del) this.items.delete(k);
      else if (op.put) this.items.set(k, copia(op.put));
      else {
        const it = this.items.get(k) || { pk: op.update.pk, sk: op.update.sk };
        Object.assign(it, copia(op.set || {}));
        for (const [a, n] of Object.entries(op.add || {})) it[a] = (it[a] || 0) + n;
        this.items.set(k, it);
      }
    }
    this._guardar();
    return { ok: true };
  }
  async sumar(pk, sk, expira) {
    const k = pk + '\n' + sk;
    const it = this.items.get(k) || { pk, sk, n: 0 };
    it.n += 1; it.expira = expira; this.items.set(k, it); this._guardar();
    return it.n;
  }
}

/* Los datos reales viven en sus propias claves («real:…») de la misma tabla: pedidos, piezas, cuentas y topes de
 * prueba no se ven en modo real ni al revés. El modo de prueba usa las claves de siempre (lo ya guardado sigue igual). */
function conModo(store, modo) {
  if (modo !== 'real') return store;
  const P = 'real:';
  const pon = (k) => ({ ...k, pk: P + k.pk });
  const quita = (i) => (i && typeof i.pk === 'string' && i.pk.startsWith(P) ? { ...i, pk: i.pk.slice(P.length) } : i);
  return {
    get: async (pk, sk) => quita(await store.get(P + pk, sk)),
    query: async (pk) => (await store.query(P + pk)).map(quita),
    transact: (ops) => store.transact(ops.map((o) => (o.put ? { ...o, put: pon(o.put) } : o.update ? { ...o, update: pon(o.update) } : { ...o, del: pon(o.del) }))),
    sumar: (pk, sk, expira) => store.sumar(P + pk, sk, expira),
  };
}

/* ---------- DynamoDB ---------- */
function marshal(v) {
  if (v === null || v === undefined) return { NULL: true };
  if (typeof v === 'string') return { S: v };
  if (typeof v === 'number') return { N: String(v) };
  if (typeof v === 'boolean') return { BOOL: v };
  if (Array.isArray(v)) return { L: v.map(marshal) };
  return { M: marshalItem(v) };
}
const marshalItem = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, marshal(v)]));
function unmarshal(a) {
  if ('S' in a) return a.S;
  if ('N' in a) return Number(a.N);
  if ('BOOL' in a) return a.BOOL;
  if ('NULL' in a) return null;
  if ('L' in a) return a.L.map(unmarshal);
  return unmarshalItem(a.M);
}
const unmarshalItem = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, unmarshal(v)]));

/* Traduce una operación genérica a su forma de TransactWriteItems. */
function traducir(tabla, op) {
  const names = {}, values = {};
  const n = (a) => { const k = '#n' + Object.keys(names).length; names[k] = a; return k; };
  const v = (x) => { const k = ':v' + Object.keys(values).length; values[k] = marshal(x); return k; };
  const cond = (op.si || []).map(([a, o, x]) => (o === 'no_existe' ? `attribute_not_exists(${n(a)})` : `${n(a)} ${o} ${v(x)}`)).join(' AND ');
  const extra = () => ({
    ...(cond ? { ConditionExpression: cond } : {}),
    ...(Object.keys(names).length ? { ExpressionAttributeNames: names } : {}),
    ...(Object.keys(values).length ? { ExpressionAttributeValues: values } : {}),
  });
  if (op.put) return { Put: { TableName: tabla, Item: marshalItem(op.put), ...extra() } };
  if (op.del) return { Delete: { TableName: tabla, Key: marshalItem(op.del), ...extra() } };
  const set = Object.entries(op.set || {}).map(([a, x]) => `${n(a)} = ${v(x)}`);
  const add = Object.entries(op.add || {}).map(([a, x]) => `${n(a)} ${v(x)}`);
  const expr = [set.length ? 'SET ' + set.join(', ') : '', add.length ? 'ADD ' + add.join(', ') : ''].filter(Boolean).join(' ');
  return { Update: { TableName: tabla, Key: marshalItem(op.update), UpdateExpression: expr, ...extra() } };
}

class DynamoStore {
  /* sdk se puede inyectar en las pruebas; en Lambda es el que trae el runtime (sin node_modules). */
  constructor(tabla, sdk = require('@aws-sdk/client-dynamodb'), region = process.env.AWS_REGION || 'us-east-2') {
    this.tabla = tabla; this.sdk = sdk; this.db = new sdk.DynamoDBClient({ region });
  }
  async get(pk, sk) {
    const r = await this.db.send(new this.sdk.GetItemCommand({ TableName: this.tabla, Key: marshalItem({ pk, sk }), ConsistentRead: true }));
    return r.Item ? unmarshalItem(r.Item) : null;
  }
  async query(pk) {
    const out = []; let desde;
    do {
      const r = await this.db.send(new this.sdk.QueryCommand({
        TableName: this.tabla, KeyConditionExpression: 'pk = :pk', ExpressionAttributeValues: { ':pk': { S: pk } }, ConsistentRead: true, ExclusiveStartKey: desde,
      }));
      out.push(...(r.Items || []).map(unmarshalItem)); desde = r.LastEvaluatedKey;
    } while (desde);
    return out;
  }
  async transact(ops) {
    const TransactItems = ops.map((op) => traducir(this.tabla, op));
    for (let intento = 0; ; intento++) {
      try { await this.db.send(new this.sdk.TransactWriteItemsCommand({ TransactItems })); return { ok: true }; }
      catch (e) {
        if (e.name !== 'TransactionCanceledException') throw e;
        const codigos = (e.CancellationReasons || []).map((r) => r.Code);
        const fallaron = codigos.map((c, i) => (c === 'ConditionalCheckFailed' ? i : null)).filter((i) => i !== null);
        if (fallaron.length) return { ok: false, fallaron };
        if (intento >= 3) throw e;                                  // choque entre transacciones: se reintenta
        await new Promise((r) => setTimeout(r, 30 * (intento + 1) + Math.random() * 40));
      }
    }
  }
  async sumar(pk, sk, expira) {
    const r = await this.db.send(new this.sdk.UpdateItemCommand({
      TableName: this.tabla, Key: marshalItem({ pk, sk }), UpdateExpression: 'SET #e = :e ADD #n :uno',
      ExpressionAttributeNames: { '#e': 'expira', '#n': 'n' }, ExpressionAttributeValues: { ':e': { N: String(expira) }, ':uno': { N: '1' } }, ReturnValues: 'UPDATED_NEW',
    }));
    return Number(r.Attributes.n.N);
  }
}

module.exports = { conModo, MemoryStore, DynamoStore, traducir, marshalItem, unmarshalItem };

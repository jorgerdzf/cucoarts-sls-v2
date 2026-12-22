/* Vista previa rotativa del menú. Las opciones viven en public/menu/previews.json (ahí se explica cómo agregar una);
   la misma lógica está en MTY_PROTOTIPO/src/sitemenu.js (si cambias una, cambia la otra). */
export type Texts = { k: string; t: string; d: string; c: string; cr: string };
export type Option = { id: string; img: string; pos?: string; href: string; hrefEn?: string; es: Texts; en: Texts };
export type Round = Record<string, Option>;

const KEY = 'cucoarts-menu-last';
let data: Promise<Record<string, Option[]> | null> | null = null;

const getData = () => data || (data = new Promise(resolve => {
  const c = window.AbortController ? new AbortController() : null;
  const to = window.setTimeout(() => c?.abort(), 2000);
  fetch('/menu/previews.json', c ? { signal: c.signal } : {})
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(j => { window.clearTimeout(to); resolve(j.secciones || null); },
      () => { window.clearTimeout(to); data = null; resolve(null); });
}));

const loadImg = (src: string) => new Promise<boolean>(resolve => { const i = new Image(); i.onload = () => resolve(true); i.onerror = () => resolve(false); i.src = src; });
const shuffle = <T,>(a: T[]): T[] => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

/** Solo se llama en escritorio. Una opción al azar por sección: nunca la anterior (si hay otra) ni una foto ya usada. Solo descarga las elegidas. Si falla, {} y quedan las tarjetas fijas. */
export async function chooseRound(): Promise<Round> {
  const secs = await getData();
  if (!secs) return {};
  let last: Record<string, string> = {};
  try { last = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* sin almacenamiento */ }
  const used = new Set<string>(), out: Round = {};
  const tasks = Object.keys(secs).map(s => {
    const list = shuffle(secs[s]).sort((a, b) => Number(a.id === last[s]) - Number(b.id === last[s]));
    const next = (): Promise<void> => {
      const i = list.findIndex(o => !used.has(o.img));
      if (i < 0) return Promise.resolve();
      const o = list.splice(i, 1)[0];
      used.add(o.img); out[s] = o;
      return loadImg(o.img).then(ok => { if (ok) return undefined; delete out[s]; return next(); });
    };
    return next();
  });
  await Promise.race([Promise.all(tasks), new Promise(r => window.setTimeout(r, 1800))]);
  const round = { ...out };
  Object.keys(round).forEach(s => { last[s] = round[s].id; });
  try { localStorage.setItem(KEY, JSON.stringify(last)); } catch { /* sin almacenamiento */ }
  return round;
}

import { useEffect, useState } from 'react';

/** Lee un JSON público ya servido por el sitio. Si falla, devuelve null y la sección que lo usa se omite (omitir lo que falta). */
export function useJson<T>(url: string): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    fetch(url).then(r => (r.ok ? r.json() : null)).then(j => { if (live && j) setData(j as T); }).catch(() => { /* sin datos: no se pinta la sección */ });
    return () => { live = false; };
  }, [url]);
  return data;
}

export type Artista = { slug: string; nombre: string; url: string; zonas: string[]; foto_mini?: string; foto?: string; tags?: string[]; relacion?: string };
export type ZonasJson = { zonas: Record<string, { n: string; color: string; abarca?: string }> };

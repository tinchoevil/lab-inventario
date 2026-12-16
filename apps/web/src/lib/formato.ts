export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function fmtNumero(n: number, decimales = 1): string {
  return n.toLocaleString('es', { maximumFractionDigits: decimales });
}

export function fmtCapacidad(gb: number): string {
  return gb >= 1000 ? `${fmtNumero(gb / 1000)} TB` : `${gb} GB`;
}

/** Une las partes que existan: "SSD · Kingston · SA400 · 240 GB". */
export function unir(...partes: (string | number | undefined | false)[]): string {
  return partes
    .map((p) => (p === undefined || p === false ? '' : String(p).trim()))
    .filter(Boolean)
    .join(' · ');
}

// SQLite guarda "2026-12-09 16:18:00" (UTC, sin zona); los ISO ya la traen.
export function fmtFecha(valor: string): string {
  const iso = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(valor) ? `${valor.replace(' ', 'T')}Z` : valor;
  const f = new Date(iso);
  return Number.isNaN(f.getTime())
    ? valor
    : f.toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
}

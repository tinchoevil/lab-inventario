import type { aRespuesta } from '../equipos/equipos.service.js';

export type EquipoExport = ReturnType<typeof aRespuesta>;

export interface DatosLaboratorio {
  institucion: string;
  nombre: string;
  ubicacion: string;
  encargado: string | null;
  equipos: EquipoExport[];
}

export interface DatosEquipo {
  institucion: string;
  laboratorio: string;
  equipo: EquipoExport;
}

// Mismas reglas que el panel de la web (apps/web/src/lib/diagnostico.ts).
export function alertas(e: EquipoExport): string[] {
  const a: string[] = [];
  if (e.sistemaOperativo === 'Windows 7' || e.sistemaOperativo === 'Windows 8') a.push('SO sin soporte');
  if (e.ram.tipo === 'Desconocida') a.push('Tipo de RAM sin identificar');
  if (e.ram.tipo !== 'Unificada' && e.ram.tamanoGb <= 4) a.push('Poca RAM (≤ 4 GB)');
  if (e.estado !== 'Operativo') a.push(e.estado);
  if (e.discos.some((d) => d.tipo === 'Sin identificar')) a.push('Disco sin identificar');
  else if (e.almacenamiento.ssdGb === 0) a.push('Sin SSD');
  return a;
}

export function fechaLegible(d = new Date()): string {
  return d.toLocaleString('es-BO', { timeZone: 'America/La_Paz', dateStyle: 'long', timeStyle: 'short' });
}

// Nombre de archivo seguro: sin tildes, espacios ni caracteres de ruta.
export function nombreArchivo(base: string, ext: string): string {
  const limpio = base
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const dia = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' });
  return `${limpio || 'inventario'}-${dia}.${ext}`;
}

export const num = (n: number): string => (n ? String(n) : '—');
export const gb = (n: number): string => (n ? `${n} GB` : '—');
export const texto = (s: string): string => s.trim() || '—';

type Item = { [k: string]: string | number };
const unir = (partes: (string | number)[]): string => partes.map((p) => String(p).trim()).filter(Boolean).join(' · ');

export const fmtDisco = (d: EquipoExport['discos'][number]): string =>
  unir([d.tipo, d.marca, d.modelo, `${d.capacidadGb} GB`]);
export const fmtModulo = (m: EquipoExport['modulosRam'][number]): string =>
  unir([`${m.capacidadGb} GB`, m.tipo === 'Desconocida' ? '' : m.tipo, m.mhz ? `${m.mhz} MHz` : '', m.marca, m.modelo]);
export const fmtTarjeta = (t: EquipoExport['tarjetasGraficas'][number]): string =>
  unir([t.tipo, t.marca, t.modelo, t.memoriaMb ? `${t.memoriaMb} MB` : '']);
export const fmtMonitor = (m: EquipoExport['monitores'][number]): string =>
  unir([m.marca, m.modelo, m.pulgadas ? `${m.pulgadas}"` : '', m.tipo, m.color, m.serie && `S/N ${m.serie}`]);
export const fmtTeclado = (t: EquipoExport['teclado']): string => unir([t.marca, t.codigo, t.idioma, t.conexion]);
export const fmtEquipo = (e: EquipoExport): string => unir([e.equipo.marca, e.equipo.modelo]);

/** Un campo de cada elemento de la lista, uno por línea (para una celda de planilla). */
export function lineas<T extends Item | object>(lista: T[], campo: (x: T) => string | number): string {
  return lista.map((x) => String(campo(x)).trim() || '—').join('\n');
}

import type { ReporteEquipo } from '../types';

export interface ArchivoLeido {
  nombre: string;
  reportes: ReporteEquipo[];
  error?: string;
}

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function esReporte(v: unknown): v is ReporteEquipo {
  return esObjeto(v) && (v.plataforma === 'windows' || v.plataforma === 'macos');
}

/** Acepta lo que guardan los scripts ({"equipos":[…]}), una lista o un solo equipo. */
export function extraerReportes(texto: string): ReporteEquipo[] {
  // Algunos editores de Windows guardan UTF-8 con BOM; JSON.parse no lo admite.
  const datos: unknown = JSON.parse(texto.replace(/^\uFEFF/, ''));
  const lista = Array.isArray(datos)
    ? datos
    : esObjeto(datos) && Array.isArray(datos.equipos)
      ? datos.equipos
      : [datos];
  if (lista.length === 0 || !lista.every(esReporte)) {
    throw new Error('no parece un archivo generado por los scripts');
  }
  return lista;
}

export async function leerArchivo(archivo: File): Promise<ArchivoLeido> {
  try {
    return { nombre: archivo.name, reportes: extraerReportes(await archivo.text()) };
  } catch (e) {
    const motivo = e instanceof SyntaxError ? 'no es un JSON válido' : (e as Error).message;
    return { nombre: archivo.name, reportes: [], error: `Se omitió: ${motivo}.` };
  }
}

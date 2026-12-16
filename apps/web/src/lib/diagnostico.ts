import type { Equipo, SistemaOperativo } from '../types';

// Windows 7 y 8 ya no reciben actualizaciones de seguridad de Microsoft.
export const SO_SIN_SOPORTE: readonly SistemaOperativo[] = ['Windows 7', 'Windows 8'];

export function sinSoporte(equipo: Equipo): boolean {
  return SO_SIN_SOPORTE.includes(equipo.sistemaOperativo);
}

export function motivosAtencion(equipo: Equipo): string[] {
  const motivos: string[] = [];
  if (equipo.estado !== 'Operativo') motivos.push(equipo.estado);
  if (sinSoporte(equipo)) motivos.push('SO sin soporte');
  if (equipo.ram.tipo === 'Desconocida') motivos.push('Tipo de RAM sin identificar');
  if (equipo.ram.tipo !== 'Unificada' && equipo.ram.tamanoGb <= 4) {
    motivos.push('Poca RAM (≤ 4 GB)');
  }
  if (equipo.discos.some((d) => d.tipo === 'Sin identificar')) motivos.push('Disco sin identificar');
  else if (equipo.almacenamiento.ssdGb === 0) motivos.push('Sin SSD');
  return motivos;
}

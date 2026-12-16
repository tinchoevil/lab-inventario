import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { DB, Db } from '../db/db.module.js';
import { equipos, instituciones, laboratorios, usuarios } from '../db/schema.js';
import { aRespuesta } from '../equipos/equipos.service.js';
import { LaboratoriosService } from '../laboratorios/laboratorios.service.js';
import { nombreArchivo, type DatosEquipo, type DatosLaboratorio } from './datos.js';
import { excelEquipo, excelLaboratorio } from './excel.js';
import { pdfEquipo, pdfLaboratorio } from './pdf.js';

export type Formato = 'xlsx' | 'pdf';
export interface Archivo {
  buffer: Buffer;
  nombre: string;
  tipo: string;
}

const TIPOS: Record<Formato, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

@Injectable()
export class ExportacionService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly labs: LaboratoriosService,
  ) {}

  private async nombreInstitucion(id: string): Promise<string> {
    const [f] = await this.db.select({ nombre: instituciones.nombre }).from(instituciones).where(eq(instituciones.id, id));
    return f?.nombre ?? '';
  }

  // Misma regla que el resto de la API: lo ajeno o no asignado responde 404.
  private async laboratorioAccesible(user: AuthUser, id: string) {
    if (!(await this.labs.idsAccesibles(user)).includes(id)) throw new NotFoundException('Laboratorio no encontrado');
    const [lab] = await this.db
      .select({
        nombre: laboratorios.nombre,
        ubicacion: laboratorios.ubicacion,
        encargado: usuarios.nombre,
      })
      .from(laboratorios)
      .leftJoin(usuarios, eq(laboratorios.encargadoId, usuarios.id))
      .where(and(eq(laboratorios.id, id), eq(laboratorios.institucionId, user.institucionId)));
    if (!lab) throw new NotFoundException('Laboratorio no encontrado');
    return lab;
  }

  async laboratorio(user: AuthUser, id: string, formato: Formato): Promise<Archivo> {
    const lab = await this.laboratorioAccesible(user, id);
    const filas = await this.db
      .select()
      .from(equipos)
      .where(and(eq(equipos.laboratorioId, id), eq(equipos.institucionId, user.institucionId)))
      .orderBy(asc(equipos.numero));
    const datos: DatosLaboratorio = {
      institucion: await this.nombreInstitucion(user.institucionId),
      nombre: lab.nombre,
      ubicacion: lab.ubicacion,
      encargado: lab.encargado,
      equipos: filas.map(aRespuesta),
    };
    const buffer = formato === 'xlsx' ? await excelLaboratorio(datos) : await pdfLaboratorio(datos);
    return { buffer, nombre: nombreArchivo(lab.nombre, formato), tipo: TIPOS[formato] };
  }

  async equipo(user: AuthUser, id: string, formato: Formato): Promise<Archivo> {
    const [fila] = await this.db
      .select()
      .from(equipos)
      .where(and(eq(equipos.id, id), eq(equipos.institucionId, user.institucionId)));
    if (!fila) throw new NotFoundException('Equipo no encontrado');
    const lab = await this.laboratorioAccesible(user, fila.laboratorioId);

    const datos: DatosEquipo = {
      institucion: await this.nombreInstitucion(user.institucionId),
      laboratorio: lab.nombre,
      equipo: aRespuesta(fila),
    };
    const buffer = formato === 'xlsx' ? await excelEquipo(datos) : await pdfEquipo(datos);
    return { buffer, nombre: nombreArchivo(`${lab.nombre}-equipo-${fila.numero}`, formato), tipo: TIPOS[formato] };
  }
}

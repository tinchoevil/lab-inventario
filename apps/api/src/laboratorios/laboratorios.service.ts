import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { esViolacionUnica } from '../common/texto.decorator.js';
import { DB, Db } from '../db/db.module.js';
import { equipos, labTokens, laboratorios, usuarios } from '../db/schema.js';
import type { ActualizarLaboratorioDto, CrearLaboratorioDto } from './dto.js';

export interface LaboratorioDto {
  id: string;
  nombre: string;
  ubicacion: string;
  encargado: { id: string; nombre: string } | null;
}

@Injectable()
export class LaboratoriosService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async listar(user: AuthUser): Promise<LaboratorioDto[]> {
    const filtros = [eq(laboratorios.institucionId, user.institucionId)];
    // Un encargado solo ve los laboratorios que tiene asignados.
    if (user.rol === 'encargado') filtros.push(eq(laboratorios.encargadoId, user.id));

    const filas = await this.db
      .select({
        id: laboratorios.id,
        nombre: laboratorios.nombre,
        ubicacion: laboratorios.ubicacion,
        encargadoId: usuarios.id,
        encargadoNombre: usuarios.nombre,
      })
      .from(laboratorios)
      .leftJoin(usuarios, eq(laboratorios.encargadoId, usuarios.id))
      .where(and(...filtros))
      .orderBy(asc(laboratorios.nombre));

    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      ubicacion: f.ubicacion,
      encargado: f.encargadoId ? { id: f.encargadoId, nombre: f.encargadoNombre ?? '' } : null,
    }));
  }

  // Identificadores de los laboratorios a los que el usuario tiene acceso.
  async idsAccesibles(user: AuthUser): Promise<string[]> {
    const filtros = [eq(laboratorios.institucionId, user.institucionId)];
    if (user.rol === 'encargado') filtros.push(eq(laboratorios.encargadoId, user.id));
    const filas = await this.db
      .select({ id: laboratorios.id })
      .from(laboratorios)
      .where(and(...filtros));
    return filas.map((f) => f.id);
  }

  async crear(user: AuthUser, dto: CrearLaboratorioDto): Promise<LaboratorioDto> {
    const encargadoId = dto.encargadoId || null;
    if (encargadoId) await this.validarEncargado(user.institucionId, encargadoId);

    const id = randomUUID();
    try {
      // Una sola sentencia: inserta solo si todavía hay cupo en el plan.
      // Así dos peticiones simultáneas no pueden superar el límite.
      const r = await this.db.run(sql`
        INSERT INTO laboratorios (id, institucion_id, nombre, ubicacion, encargado_id)
        SELECT ${id}, ${user.institucionId}, ${dto.nombre}, ${dto.ubicacion ?? ''}, ${encargadoId}
        WHERE (SELECT count(*) FROM laboratorios WHERE institucion_id = ${user.institucionId})
            < (SELECT max_laboratorios FROM instituciones WHERE id = ${user.institucionId})
      `);
      if (r.rowsAffected === 0) {
        throw new ForbiddenException(
          'Tu plan no permite registrar más laboratorios. Amplía tu plan para agregar otro.',
        );
      }
    } catch (e) {
      if (esViolacionUnica(e)) {
        throw new ConflictException('Ya tienes un laboratorio con ese nombre.');
      }
      throw e;
    }
    return this.obtener(user.institucionId, id);
  }

  async actualizar(
    user: AuthUser,
    id: string,
    dto: ActualizarLaboratorioDto,
  ): Promise<LaboratorioDto> {
    await this.exigirDeLaInstitucion(user.institucionId, id);

    const cambios: Partial<typeof laboratorios.$inferInsert> = {};
    if (dto.nombre !== undefined) cambios.nombre = dto.nombre;
    if (dto.ubicacion !== undefined) cambios.ubicacion = dto.ubicacion;
    if (dto.encargadoId !== undefined) {
      if (dto.encargadoId) await this.validarEncargado(user.institucionId, dto.encargadoId);
      cambios.encargadoId = dto.encargadoId || null;
    }

    if (Object.keys(cambios).length > 0) {
      try {
        await this.db
          .update(laboratorios)
          .set(cambios)
          .where(and(eq(laboratorios.id, id), eq(laboratorios.institucionId, user.institucionId)));
      } catch (e) {
        if (esViolacionUnica(e)) {
          throw new ConflictException('Ya tienes un laboratorio con ese nombre.');
        }
        throw e;
      }
    }
    return this.obtener(user.institucionId, id);
  }

  async eliminar(user: AuthUser, id: string): Promise<void> {
    await this.exigirDeLaInstitucion(user.institucionId, id);
    // Se borran también los equipos del laboratorio.
    await this.db.transaction(async (tx) => {
      await tx
        .delete(labTokens)
        .where(and(eq(labTokens.laboratorioId, id), eq(labTokens.institucionId, user.institucionId)));
      await tx
        .delete(equipos)
        .where(and(eq(equipos.laboratorioId, id), eq(equipos.institucionId, user.institucionId)));
      await tx
        .delete(laboratorios)
        .where(and(eq(laboratorios.id, id), eq(laboratorios.institucionId, user.institucionId)));
    });
  }

  private async obtener(institucionId: string, id: string): Promise<LaboratorioDto> {
    const [f] = await this.db
      .select({
        id: laboratorios.id,
        nombre: laboratorios.nombre,
        ubicacion: laboratorios.ubicacion,
        encargadoId: usuarios.id,
        encargadoNombre: usuarios.nombre,
      })
      .from(laboratorios)
      .leftJoin(usuarios, eq(laboratorios.encargadoId, usuarios.id))
      .where(and(eq(laboratorios.id, id), eq(laboratorios.institucionId, institucionId)))
      .limit(1);
    if (!f) throw new NotFoundException('Laboratorio no encontrado.');
    return {
      id: f.id,
      nombre: f.nombre,
      ubicacion: f.ubicacion,
      encargado: f.encargadoId ? { id: f.encargadoId, nombre: f.encargadoNombre ?? '' } : null,
    };
  }

  // Responde 404 (no 403) para no revelar que existe un laboratorio de otra institución.
  private async exigirDeLaInstitucion(institucionId: string, id: string): Promise<void> {
    const [f] = await this.db
      .select({ id: laboratorios.id })
      .from(laboratorios)
      .where(and(eq(laboratorios.id, id), eq(laboratorios.institucionId, institucionId)))
      .limit(1);
    if (!f) throw new NotFoundException('Laboratorio no encontrado.');
  }

  private async validarEncargado(institucionId: string, usuarioId: string): Promise<void> {
    const [u] = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(
        and(
          eq(usuarios.id, usuarioId),
          eq(usuarios.institucionId, institucionId),
          eq(usuarios.activo, true),
          inArray(usuarios.rol, ['encargado', 'admin']),
        ),
      )
      .limit(1);
    if (!u) {
      throw new BadRequestException(
        'El encargado debe ser un usuario activo con rol de encargado o administrador.',
      );
    }
  }
}

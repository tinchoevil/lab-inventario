import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { DB, Db } from '../db/db.module.js';
import { labTokens } from '../db/schema.js';
import { LaboratoriosService } from '../laboratorios/laboratorios.service.js';

const MAX_ACTIVOS = 10;

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

function aRespuesta(f: typeof labTokens.$inferSelect) {
  return {
    id: f.id,
    nombre: f.nombre,
    prefijo: f.prefijo,
    creadoEn: f.creadoEn,
    ultimoUso: f.ultimoUso,
    revocado: f.revocadoEn !== null,
  };
}

@Injectable()
export class TokensService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly labs: LaboratoriosService,
  ) {}

  // Lo ajeno (o no asignado a un encargado) responde 404, como en el resto de la API.
  async exigirAcceso(user: AuthUser, laboratorioId: string): Promise<void> {
    if (!(await this.labs.idsAccesibles(user)).includes(laboratorioId)) {
      throw new NotFoundException('Laboratorio no encontrado');
    }
  }

  async listar(user: AuthUser, laboratorioId: string) {
    await this.exigirAcceso(user, laboratorioId);
    const filas = await this.db
      .select()
      .from(labTokens)
      .where(and(eq(labTokens.laboratorioId, laboratorioId), eq(labTokens.institucionId, user.institucionId)))
      .orderBy(desc(labTokens.creadoEn));
    return filas.map(aRespuesta);
  }

  async crear(user: AuthUser, laboratorioId: string, nombre: string) {
    await this.exigirAcceso(user, laboratorioId);
    const activos = await this.db
      .select({ id: labTokens.id })
      .from(labTokens)
      .where(and(eq(labTokens.laboratorioId, laboratorioId), isNull(labTokens.revocadoEn)));
    if (activos.length >= MAX_ACTIVOS) {
      throw new ConflictException(`Ya hay ${MAX_ACTIVOS} tokens activos en este laboratorio. Revoca alguno primero.`);
    }

    // El token completo solo existe en esta respuesta; en la base queda su hash.
    const token = `lab_${randomBytes(24).toString('base64url')}`;
    const id = randomUUID();
    await this.db.insert(labTokens).values({
      id,
      institucionId: user.institucionId,
      laboratorioId,
      nombre,
      tokenHash: hashToken(token),
      prefijo: token.slice(0, 8),
    });
    const [f] = await this.db.select().from(labTokens).where(eq(labTokens.id, id));
    return { ...aRespuesta(f), token };
  }

  async revocar(user: AuthUser, laboratorioId: string, tokenId: string): Promise<void> {
    await this.exigirAcceso(user, laboratorioId);
    const r = await this.db
      .update(labTokens)
      .set({ revocadoEn: new Date().toISOString() })
      .where(
        and(
          eq(labTokens.id, tokenId),
          eq(labTokens.laboratorioId, laboratorioId),
          eq(labTokens.institucionId, user.institucionId),
          isNull(labTokens.revocadoEn),
        ),
      );
    if (r.rowsAffected === 0) throw new NotFoundException('Token no encontrado');
  }
}

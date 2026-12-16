import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DB, Db } from '../db/db.module.js';
import { labTokens } from '../db/schema.js';
import { hashToken } from './tokens.service.js';

export interface Agente {
  institucionId: string;
  laboratorioId: string;
  tokenId: string;
}

// Autentica a un script con el token de un laboratorio (no es un usuario).
@Injectable()
export class LabTokenGuard implements CanActivate {
  constructor(@Inject(DB) private readonly db: Db) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; agente?: Agente }>();
    const m = /^Bearer (lab_[A-Za-z0-9_-]{20,80})$/.exec(req.headers.authorization ?? '');
    if (!m) throw new UnauthorizedException('Falta el token del laboratorio.');

    const [t] = await this.db
      .select()
      .from(labTokens)
      .where(and(eq(labTokens.tokenHash, hashToken(m[1])), isNull(labTokens.revocadoEn)));
    if (!t) throw new UnauthorizedException('El token no es válido o fue revocado.');

    req.agente = { institucionId: t.institucionId, laboratorioId: t.laboratorioId, tokenId: t.id };
    // Solo informativo ("último uso"): si falla, no debe impedir el registro.
    await this.db
      .update(labTokens)
      .set({ ultimoUso: new Date().toISOString() })
      .where(eq(labTokens.id, t.id))
      .catch(() => undefined);
    return true;
  }
}

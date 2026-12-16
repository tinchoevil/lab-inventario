import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { eq } from 'drizzle-orm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DB, Db } from '../db/db.module.js';
import { Rol, usuarios } from '../db/schema.js';

export interface JwtPayload {
  sub: string;
}

export interface AuthUser {
  id: string;
  institucionId: string;
  nombre: string;
  email: string;
  rol: Rol;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @Inject(DB) private readonly db: Db,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Se consulta la base en cada petición para que un usuario desactivado
  // o con rol cambiado pierda acceso sin esperar a que expire el token.
  async validate(payload: JwtPayload): Promise<AuthUser> {
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, payload.sub))
      .limit(1);
    if (!u || !u.activo) throw new UnauthorizedException();
    return {
      id: u.id,
      institucionId: u.institucionId,
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
    };
  }
}

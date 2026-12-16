import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { DB, Db } from '../db/db.module.js';
import { instituciones, usuarios } from '../db/schema.js';
import { DemoService } from './demo.service.js';
import { LoginDto, RegisterDto } from './dto.js';

// Hash falso para igualar el tiempo de respuesta cuando el email no existe.
const DUMMY_HASH = bcrypt.hashSync('no-existe', 10);

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly jwt: JwtService,
    private readonly demo: DemoService,
  ) {}

  async register(dto: RegisterDto) {
    const existente = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.email, dto.email))
      .limit(1);
    if (existente.length > 0) {
      throw new ConflictException('Ya existe una cuenta con ese correo');
    }

    const institucionId = randomUUID();
    const usuarioId = randomUUID();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    try {
      await this.db.transaction(async (tx) => {
        await tx
          .insert(instituciones)
          .values({ id: institucionId, nombre: dto.institucion });
        await tx.insert(usuarios).values({
          id: usuarioId,
          institucionId,
          nombre: dto.nombre,
          email: dto.email,
          passwordHash,
          rol: 'admin',
        });
      });
    } catch (e) {
      // Dos registros simultáneos con el mismo correo: gana el índice único.
      if (String(e).includes('UNIQUE')) {
        throw new ConflictException('Ya existe una cuenta con ese correo');
      }
      throw e;
    }

    return this.firmar(usuarioId);
  }

  async login(dto: LoginDto) {
    const [u] = await this.db
      .select()
      .from(usuarios)
      .where(eq(usuarios.email, dto.email))
      .limit(1);

    const ok = await bcrypt.compare(dto.password, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !ok || !u.activo) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }
    return this.firmar(u.id);
  }

  async entrarDemo() {
    return this.firmar(await this.demo.crear());
  }

  async perfil(usuarioId: string) {
    const [fila] = await this.db
      .select({
        id: usuarios.id,
        nombre: usuarios.nombre,
        email: usuarios.email,
        rol: usuarios.rol,
        institucion: {
          id: instituciones.id,
          nombre: instituciones.nombre,
          maxLaboratorios: instituciones.maxLaboratorios,
          esDemo: instituciones.esDemo,
        },
      })
      .from(usuarios)
      .innerJoin(instituciones, eq(usuarios.institucionId, instituciones.id))
      .where(eq(usuarios.id, usuarioId))
      .limit(1);
    return fila;
  }

  private async firmar(usuarioId: string) {
    const accessToken = await this.jwt.signAsync({ sub: usuarioId });
    return { accessToken, usuario: await this.perfil(usuarioId) };
  }
}

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { esViolacionUnica } from '../common/texto.decorator.js';
import { DB, Db } from '../db/db.module.js';
import { laboratorios, usuarios } from '../db/schema.js';
import type { ActualizarUsuarioDto, CrearUsuarioDto } from './dto.js';

const PUBLICO = {
  id: usuarios.id,
  nombre: usuarios.nombre,
  email: usuarios.email,
  rol: usuarios.rol,
  activo: usuarios.activo,
  creadoEn: usuarios.creadoEn,
};

@Injectable()
export class UsuariosService {
  constructor(@Inject(DB) private readonly db: Db) {}

  listar(admin: AuthUser) {
    return this.db
      .select(PUBLICO)
      .from(usuarios)
      .where(eq(usuarios.institucionId, admin.institucionId))
      .orderBy(asc(usuarios.nombre));
  }

  async crear(admin: AuthUser, dto: CrearUsuarioDto) {
    const [existe] = await this.db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(eq(usuarios.email, dto.email))
      .limit(1);
    if (existe) throw new ConflictException('Ya existe una cuenta con ese correo.');

    const id = randomUUID();
    try {
      await this.db.insert(usuarios).values({
        id,
        institucionId: admin.institucionId,
        nombre: dto.nombre,
        email: dto.email,
        passwordHash: await bcrypt.hash(dto.password, 10),
        rol: dto.rol,
      });
    } catch (e) {
      if (esViolacionUnica(e)) throw new ConflictException('Ya existe una cuenta con ese correo.');
      throw e;
    }
    return this.obtener(admin.institucionId, id);
  }

  async actualizar(admin: AuthUser, id: string, dto: ActualizarUsuarioDto) {
    const objetivo = await this.obtener(admin.institucionId, id);

    // Evita que la institución se quede sin administrador activo.
    if (id === admin.id) {
      const cambiaRol = dto.rol !== undefined && dto.rol !== objetivo.rol;
      if (cambiaRol || dto.activo === false) {
        throw new BadRequestException('No puedes cambiar tu propio rol ni desactivar tu cuenta.');
      }
    }

    const cambios: Partial<typeof usuarios.$inferInsert> = {};
    if (dto.nombre !== undefined) cambios.nombre = dto.nombre;
    if (dto.rol !== undefined) cambios.rol = dto.rol;
    if (dto.activo !== undefined) cambios.activo = dto.activo;
    if (dto.password !== undefined) cambios.passwordHash = await bcrypt.hash(dto.password, 10);

    const rolFinal = dto.rol ?? objetivo.rol;
    const activoFinal = dto.activo ?? objetivo.activo;
    const puedeSerEncargado = activoFinal && (rolFinal === 'encargado' || rolFinal === 'admin');

    await this.db.transaction(async (tx) => {
      if (Object.keys(cambios).length > 0) {
        await tx
          .update(usuarios)
          .set(cambios)
          .where(and(eq(usuarios.id, id), eq(usuarios.institucionId, admin.institucionId)));
      }
      // Si ya no puede ser encargado, se le quitan los laboratorios asignados.
      if (!puedeSerEncargado) {
        await tx
          .update(laboratorios)
          .set({ encargadoId: null })
          .where(
            and(eq(laboratorios.encargadoId, id), eq(laboratorios.institucionId, admin.institucionId)),
          );
      }
    });
    return this.obtener(admin.institucionId, id);
  }

  // 404 también cuando el usuario existe pero es de otra institución.
  private async obtener(institucionId: string, id: string) {
    const [u] = await this.db
      .select(PUBLICO)
      .from(usuarios)
      .where(and(eq(usuarios.id, id), eq(usuarios.institucionId, institucionId)))
      .limit(1);
    if (!u) throw new NotFoundException('Usuario no encontrado.');
    return u;
  }
}

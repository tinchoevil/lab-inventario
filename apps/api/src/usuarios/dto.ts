import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Texto } from '../common/texto.decorator.js';
import { ROLES, type Rol } from '../db/schema.js';

const normEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class CrearUsuarioDto {
  @Texto(120, 2)
  nombre: string;

  @Transform(normEmail)
  @IsEmail()
  @MaxLength(200)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72) // bcrypt ignora lo que pase de 72 bytes
  password: string;

  @IsIn(ROLES)
  rol: Rol;
}

export class ActualizarUsuarioDto {
  @IsOptional()
  @Texto(120, 2)
  nombre?: string;

  @IsOptional()
  @IsIn(ROLES)
  rol?: Rol;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  // Restablece la contraseña del usuario.
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password?: string;
}

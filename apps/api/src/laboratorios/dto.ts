import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Texto } from '../common/texto.decorator.js';

export class CrearLaboratorioDto {
  @Texto(80, 2)
  nombre: string;

  @IsOptional()
  @Texto(120)
  ubicacion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  encargadoId?: string | null;
}

export class ActualizarLaboratorioDto {
  @IsOptional()
  @Texto(80, 2)
  nombre?: string;

  @IsOptional()
  @Texto(120)
  ubicacion?: string;

  // null quita al encargado actual; si se omite, no cambia.
  @IsOptional()
  @IsString()
  @MaxLength(64)
  encargadoId?: string | null;
}

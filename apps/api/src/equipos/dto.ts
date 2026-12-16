import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Texto } from '../common/texto.decorator.js';
import {
  COLORES,
  CONEXIONES_TECLADO,
  ESTADOS_EQUIPO,
  IDIOMAS_TECLADO,
  SISTEMAS,
  TIPOS_DISCO,
  TIPOS_EQUIPO,
  TIPOS_GRAFICO,
  TIPOS_MONITOR,
  TIPOS_RAM,
} from '../db/schema.js';

const NUM = { allowNaN: false, allowInfinity: false } as const;
// Opciones de un campo no obligatorio: la lista más '' (sin dato).
const OPCIONAL = <T extends readonly string[]>(l: T): string[] => [...l, ''];

class PlacaDto {
  @Texto(40) socket: string;
  @Texto(60) marca: string;
  @Texto(60) modelo: string;
  @Texto(40) chipset: string;
}

class RamDto {
  @IsInt() @Min(1) @Max(16) slotsTotal: number;
  @IsInt() @Min(0) @Max(16) slotsOcupados: number;
  @IsNumber(NUM) @Min(0.25) @Max(4096) tamanoGb: number;
  @IsIn(TIPOS_RAM) tipo: (typeof TIPOS_RAM)[number];
  @IsNumber(NUM) @Min(0) @Max(8192) maxGb: number;
}

class GraficosDto {
  @IsIn(TIPOS_GRAFICO) tipo: (typeof TIPOS_GRAFICO)[number];
  @IsInt() @Min(0) @Max(1_000_000) memoriaMb: number;
}

class AlmacenamientoDto {
  @IsNumber(NUM) @Min(0) @Max(100_000) hddGb: number;
  @IsNumber(NUM) @Min(0) @Max(100_000) ssdGb: number;
}

class DiscoDto {
  @IsIn(TIPOS_DISCO) tipo: (typeof TIPOS_DISCO)[number];
  @Texto(60) marca: string;
  @Texto(100) modelo: string;
  @IsNumber(NUM) @Min(1) @Max(100_000) capacidadGb: number;
}

class ModuloRamDto {
  @Texto(60) marca: string;
  @Texto(100) modelo: string;
  @IsNumber(NUM) @Min(0.25) @Max(4096) capacidadGb: number;
  @IsIn(TIPOS_RAM) tipo: (typeof TIPOS_RAM)[number];
  @IsInt() @Min(0) @Max(20000) mhz: number;
}

class TarjetaGraficaDto {
  @IsIn(TIPOS_GRAFICO) tipo: (typeof TIPOS_GRAFICO)[number];
  @Texto(60) marca: string;
  @Texto(120) modelo: string;
  @IsInt() @Min(0) @Max(1_000_000) memoriaMb: number;
}

class MonitorDto {
  @Texto(60) marca: string;
  @Texto(100) modelo: string;
  @Texto(100) serie: string;
  @IsOptional() @IsIn(OPCIONAL(TIPOS_MONITOR)) tipo?: string;
  @IsOptional() @IsIn(OPCIONAL(COLORES)) color?: string;
  @IsOptional() @IsNumber(NUM) @Min(0) @Max(200) pulgadas?: number;
}

class TecladoDto {
  @Texto(60) marca: string;
  @Texto(60) codigo: string;
  @IsOptional() @IsIn(OPCIONAL(IDIOMAS_TECLADO)) idioma?: string;
  @IsOptional() @IsIn(OPCIONAL(CONEXIONES_TECLADO)) conexion?: string;
}

class EquipoInfoDto {
  @Texto(60) marca: string;
  @Texto(100) modelo: string;
  @Texto(100) serie: string;
  @IsIn(OPCIONAL(TIPOS_EQUIPO)) tipo: string;
}

class PerifericoDto {
  @Texto(60) marca: string;
  @Texto(60) codigo: string;
}

// El origen (Automático / Manual) lo decide el servidor, no el cliente.
export class EquipoDto {
  @IsString() @MaxLength(64) laboratorioId: string;
  @IsInt() @Min(1) @Max(9999) numero: number;
  @Texto(120, 1) procesador: string;

  // IsObject es necesario: sin él, un bloque ausente pasa la validación anidada.
  @IsObject() @ValidateNested() @Type(() => PlacaDto) placa: PlacaDto;
  @IsObject() @ValidateNested() @Type(() => RamDto) ram: RamDto;
  // graficos, almacenamiento y monitor son el formato resumido: se pueden omitir si se envía la lista
  // detallada (tarjetasGraficas, discos, monitores), de la que el servidor deriva el resumen.
  @IsOptional() @IsObject() @ValidateNested() @Type(() => GraficosDto) graficos?: GraficosDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => AlmacenamientoDto) almacenamiento?: AlmacenamientoDto;

  @IsOptional() @IsArray() @ArrayMaxSize(8) @ValidateNested({ each: true }) @Type(() => DiscoDto)
  discos?: DiscoDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(16) @ValidateNested({ each: true }) @Type(() => ModuloRamDto)
  modulosRam?: ModuloRamDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(4) @ValidateNested({ each: true }) @Type(() => TarjetaGraficaDto)
  tarjetasGraficas?: TarjetaGraficaDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(6) @ValidateNested({ each: true }) @Type(() => MonitorDto)
  monitores?: MonitorDto[];

  @IsIn(SISTEMAS) sistemaOperativo: (typeof SISTEMAS)[number];

  @IsObject() @ValidateNested() @Type(() => TecladoDto) teclado: TecladoDto;
  @IsObject() @ValidateNested() @Type(() => PerifericoDto) mouse: PerifericoDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => PerifericoDto) monitor?: PerifericoDto;

  // Identificación y gestión (todo opcional).
  @IsOptional() @IsObject() @ValidateNested() @Type(() => EquipoInfoDto) equipo?: EquipoInfoDto;
  @IsOptional() @Texto(60) codigoInventario?: string;
  @IsOptional() @IsIn(ESTADOS_EQUIPO) estado?: (typeof ESTADOS_EQUIPO)[number];
  @IsOptional() @Texto(100) ubicacion?: string;
  @IsOptional() @Texto(500) observaciones?: string;
}

import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Texto } from '../common/texto.decorator.js';

// Lo que detecta un script. Todo es opcional: lo que no se pudo identificar se
// completa a mano en la web. El servidor decide qué significa cada dato.

class HuellaDto {
  @IsOptional() @Texto(120) uuid?: string;
  @IsOptional() @Texto(120) serialEquipo?: string;
  @IsOptional() @Texto(120) serialPlaca?: string;
  @IsOptional() @Texto(120) nombreEquipo?: string;
}

class PlacaReporteDto {
  @IsOptional() @Texto(120) marca?: string;
  @IsOptional() @Texto(120) modelo?: string;
  // Texto tal como lo informa el equipo ("LGA1155", "SOCKET 0"...).
  @IsOptional() @Texto(120) socket?: string;
  // Nombre del controlador LPC/puente ISA de la placa: en Intel suele incluir el chipset
  // ("Intel(R) H61 Express Chipset Family LPC Interface Controller").
  @IsOptional() @Texto(200) lpc?: string;
}

class EquipoReporteDto {
  @IsOptional() @Texto(100) fabricante?: string;
  @IsOptional() @Texto(100) modelo?: string;
  @IsOptional() @Texto(100) serie?: string;
  // Código SMBIOS del tipo de chasis (3 = escritorio, 9 = laptop, 13 = todo en uno...) o el texto ya resuelto.
  @IsOptional() @IsInt() @Min(0) @Max(255) chasis?: number;
  @IsOptional() @Texto(40) tipoTexto?: string;
}

class ModuloReporteDto {
  // Fabricante tal como lo informa el módulo: nombre o código JEDEC ("859B").
  @IsOptional() @Texto(60) fabricante?: string;
  @IsOptional() @Texto(100) parte?: string;
  @IsNumber() @Min(0) @Max(2 ** 50) capacidadBytes!: number;
  @IsOptional() @IsInt() @Min(0) @Max(20000) mhz?: number;
  @IsOptional() @IsInt() @Min(0) @Max(255) tipoCodigo?: number;
  @IsOptional() @Texto(40) tipoTexto?: string;
}

class RamReporteDto {
  // Un elemento por módulo instalado (marca, número de parte, tamaño).
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(32)
  @ValidateNested({ each: true })
  @Type(() => ModuloReporteDto)
  detalle?: ModuloReporteDto[];

  @IsOptional() @IsNumber() @Min(0) @Max(4096) tamanoGb?: number;
  @IsOptional() @IsInt() @Min(0) @Max(64) modulos?: number;
  @IsOptional() @IsInt() @Min(0) @Max(64) slotsTotal?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(16384) maxGb?: number;
  // Código SMBIOS del tipo de memoria (24 = DDR3, 26 = DDR4...) o el texto ("DDR4").
  @IsOptional() @IsInt() @Min(0) @Max(255) tipoCodigo?: number;
  @IsOptional() @Texto(40) tipoTexto?: string;
  @IsOptional() @IsInt() @Min(0) @Max(20000) mhz?: number;
  @IsOptional() @IsBoolean() unificada?: boolean;
}

class GraficoReporteDto {
  @IsOptional() @Texto(200) nombre?: string;
  @IsOptional() @Texto(60) fabricante?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(1_000_000) memoriaMb?: number;
}

class DiscoReporteDto {
  @IsOptional() @Texto(200) modelo?: string;
  // Fabricante si el sistema lo informa; si no, se deduce del modelo.
  @IsOptional() @Texto(60) marca?: string;
  @IsNumber() @Min(0) @Max(1e15) tamanoBytes!: number;
  // 'SSD' | 'HDD' cuando el sistema lo informa; si no, se deduce del modelo.
  @IsOptional() @Texto(30) tipo?: string;
}

class SoReporteDto {
  @IsOptional() @Texto(200) nombre?: string;
  @IsOptional() @Texto(60) version?: string;
  @IsOptional() @Texto(30) build?: string;
}

class MonitorReporteDto {
  // Código de fabricante del EDID ("DEL", "GSM"...) o el nombre ya legible.
  @IsOptional() @Texto(100) fabricante?: string;
  @IsOptional() @Texto(100) modelo?: string;
  @IsOptional() @Texto(100) serie?: string;
  // Diagonal en pulgadas si la pantalla informa su tamaño físico.
  @IsOptional() @IsNumber() @Min(0) @Max(500) pulgadas?: number;
}

class PerifericoReporteDto {
  @IsOptional() @Texto(100) marca?: string;
  @IsOptional() @Texto(100) codigo?: string;
}

export class ReporteDto {
  @IsIn(['windows', 'macos']) plataforma!: 'windows' | 'macos';

  // Número que el encargado le da al equipo (el de la etiqueta). Si falta, se asigna el siguiente libre.
  @IsOptional() @IsInt() @Min(1) @Max(9999) numero?: number;

  @IsOptional() @IsObject() @ValidateNested() @Type(() => HuellaDto) huella?: HuellaDto;
  @IsOptional() @Texto(200) procesador?: string;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => PlacaReporteDto) placa?: PlacaReporteDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => RamReporteDto) ram?: RamReporteDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => GraficoReporteDto)
  graficos?: GraficoReporteDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(16)
  @ValidateNested({ each: true })
  @Type(() => DiscoReporteDto)
  discos?: DiscoReporteDto[];

  @IsOptional() @IsObject() @ValidateNested() @Type(() => EquipoReporteDto) equipo?: EquipoReporteDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => SoReporteDto) so?: SoReporteDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => MonitorReporteDto) monitor?: MonitorReporteDto;
  // Todas las pantallas conectadas (si falta, se usa `monitor`).
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => MonitorReporteDto)
  monitores?: MonitorReporteDto[];
  @IsOptional() @IsObject() @ValidateNested() @Type(() => PerifericoReporteDto) teclado?: PerifericoReporteDto;
  @IsOptional() @IsObject() @ValidateNested() @Type(() => PerifericoReporteDto) mouse?: PerifericoReporteDto;
}

export class ImportarDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ReporteDto)
  equipos!: ReporteDto[];
}

export class CrearTokenDto {
  @Texto(60, 1) nombre!: string;
}

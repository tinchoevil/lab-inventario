import { BadRequestException, Controller, Get, Param, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { ExportacionService, type Archivo, type Formato } from './exportacion.service.js';

// Generar archivos cuesta más que una consulta: límite propio.
const LIMITE = { default: { limit: 20, ttl: 60_000 } };

function formatoValido(f: string | undefined): Formato {
  if (f === 'xlsx' || f === 'pdf') return f;
  throw new BadRequestException('El formato debe ser xlsx o pdf');
}

function descarga(a: Archivo): StreamableFile {
  return new StreamableFile(a.buffer, {
    type: a.tipo,
    disposition: `attachment; filename="${a.nombre}"`,
    length: a.buffer.length,
  });
}

// Cualquier rol con acceso al laboratorio puede exportarlo (también el lector).
@Controller('exportar')
@UseGuards(JwtAuthGuard)
@Throttle(LIMITE)
export class ExportacionController {
  constructor(private readonly servicio: ExportacionService) {}

  @Get('laboratorio/:id')
  async laboratorio(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('formato') formato?: string) {
    return descarga(await this.servicio.laboratorio(user, id, formatoValido(formato)));
  }

  @Get('equipo/:id')
  async equipo(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('formato') formato?: string) {
    return descarga(await this.servicio.equipo(user, id, formatoValido(formato)));
  }
}

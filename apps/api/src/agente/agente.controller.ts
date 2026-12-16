import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
  StreamableFile,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AgenteService, ErrorReporte, type Resultado } from './agente.service.js';
import { CrearTokenDto, ImportarDto, ReporteDto } from './dto.js';
import { LabTokenGuard, type Agente } from './lab-token.guard.js';
import { TokensService } from './tokens.service.js';

// dist/agente/ -> apps/api/scripts/
const CARPETA_SCRIPTS = path.resolve(import.meta.dirname, '..', '..', 'scripts');
const SCRIPTS: Record<string, { archivo: string; tipo: string }> = {
  windows: { archivo: 'registrar-equipo.ps1', tipo: 'text/plain; charset=utf-8' },
  macos: { archivo: 'registrar-equipo.sh', tipo: 'text/plain; charset=utf-8' },
};

// Muchos equipos de un mismo laboratorio salen por la misma IP: el límite es holgado.
const LIMITE_AGENTE = { default: { limit: 300, ttl: 60_000 } };

/** Lo que usan los scripts: se identifican con el token de un laboratorio, no con un usuario. */
@Controller('agente')
export class AgenteController {
  constructor(private readonly agente: AgenteService) {}

  @Post('equipos')
  @HttpCode(200)
  @UseGuards(LabTokenGuard)
  @Throttle(LIMITE_AGENTE)
  async registrar(@Req() req: { agente: Agente }, @Body() dto: ReporteDto): Promise<Resultado> {
    try {
      return await this.agente.registrar(req.agente.institucionId, req.agente.laboratorioId, dto);
    } catch (e) {
      if (e instanceof ErrorReporte) throw new UnprocessableEntityException(e.message);
      throw e;
    }
  }

  // Público: son los mismos scripts para todos; el token se pone al descargarlos desde la web.
  @Get('scripts/:so')
  async script(@Param('so') so: string): Promise<StreamableFile> {
    const s = SCRIPTS[so];
    if (!s) throw new NotFoundException('Script no encontrado');
    const contenido = await readFile(path.join(CARPETA_SCRIPTS, s.archivo));
    return new StreamableFile(contenido, {
      type: s.tipo,
      disposition: `attachment; filename="${s.archivo}"`,
      length: contenido.length,
    });
  }
}

export interface ResultadoImportacion {
  indice: number;
  ok: boolean;
  accion?: Resultado['accion'];
  numero?: number;
  advertencias: string[];
  error?: string;
}

/** Lo que usa la web: gestión de tokens e importación de archivos JSON generados por los scripts. */
@Controller('laboratorios/:laboratorioId')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin', 'encargado')
export class RegistroAutomaticoController {
  constructor(
    private readonly tokens: TokensService,
    private readonly agente: AgenteService,
  ) {}

  @Get('tokens')
  listar(@CurrentUser() user: AuthUser, @Param('laboratorioId') id: string) {
    return this.tokens.listar(user, id);
  }

  @Post('tokens')
  crear(@CurrentUser() user: AuthUser, @Param('laboratorioId') id: string, @Body() dto: CrearTokenDto) {
    return this.tokens.crear(user, id, dto.nombre);
  }

  @Delete('tokens/:tokenId')
  @HttpCode(204)
  revocar(@CurrentUser() user: AuthUser, @Param('laboratorioId') id: string, @Param('tokenId') tokenId: string) {
    return this.tokens.revocar(user, id, tokenId);
  }

  @Post('importar')
  @HttpCode(200)
  async importar(
    @CurrentUser() user: AuthUser,
    @Param('laboratorioId') id: string,
    @Body() dto: ImportarDto,
  ): Promise<{ resultados: ResultadoImportacion[] }> {
    await this.tokens.exigirAcceso(user, id);
    const resultados: ResultadoImportacion[] = [];
    // Uno por uno: el número automático depende del anterior y un error no debe frenar a los demás.
    for (const [indice, reporte] of dto.equipos.entries()) {
      try {
        const r = await this.agente.registrar(user.institucionId, id, reporte);
        resultados.push({ indice, ok: true, accion: r.accion, numero: r.numero, advertencias: r.advertencias });
      } catch (e) {
        if (!(e instanceof ErrorReporte)) throw e;
        resultados.push({ indice, ok: false, advertencias: [], error: e.message });
      }
    }
    return { resultados };
  }
}

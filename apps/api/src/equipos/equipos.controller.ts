import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { EquipoDto } from './dto.js';
import { EquiposService } from './equipos.service.js';

@Controller('equipos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EquiposController {
  constructor(private readonly servicio: EquiposService) {}

  @Get()
  listar(@CurrentUser() user: AuthUser, @Query('laboratorioId') laboratorioId?: string) {
    return this.servicio.listar(user, laboratorioId);
  }

  @Post()
  @Roles('admin', 'encargado')
  crear(@CurrentUser() user: AuthUser, @Body() dto: EquipoDto) {
    return this.servicio.crear(user, dto);
  }

  @Put(':id')
  @Roles('admin', 'encargado')
  actualizar(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: EquipoDto) {
    return this.servicio.actualizar(user, id, dto);
  }

  @Delete(':id')
  @Roles('admin', 'encargado')
  @HttpCode(204)
  eliminar(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.servicio.eliminar(user, id);
  }
}

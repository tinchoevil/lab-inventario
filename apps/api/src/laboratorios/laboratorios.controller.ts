import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ActualizarLaboratorioDto, CrearLaboratorioDto } from './dto.js';
import { LaboratoriosService } from './laboratorios.service.js';

@Controller('laboratorios')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LaboratoriosController {
  constructor(private readonly servicio: LaboratoriosService) {}

  @Get()
  listar(@CurrentUser() user: AuthUser) {
    return this.servicio.listar(user);
  }

  @Post()
  @Roles('admin')
  crear(@CurrentUser() user: AuthUser, @Body() dto: CrearLaboratorioDto) {
    return this.servicio.crear(user, dto);
  }

  @Patch(':id')
  @Roles('admin')
  actualizar(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ActualizarLaboratorioDto,
  ) {
    return this.servicio.actualizar(user, id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  eliminar(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.servicio.eliminar(user, id);
  }
}

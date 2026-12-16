import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './dto.js';
import { UsuariosService } from './usuarios.service.js';

@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class UsuariosController {
  constructor(private readonly servicio: UsuariosService) {}

  @Get()
  listar(@CurrentUser() admin: AuthUser) {
    return this.servicio.listar(admin);
  }

  @Post()
  crear(@CurrentUser() admin: AuthUser, @Body() dto: CrearUsuarioDto) {
    return this.servicio.crear(admin, dto);
  }

  @Patch(':id')
  actualizar(
    @CurrentUser() admin: AuthUser,
    @Param('id') id: string,
    @Body() dto: ActualizarUsuarioDto,
  ) {
    return this.servicio.actualizar(admin, id, dto);
  }
}

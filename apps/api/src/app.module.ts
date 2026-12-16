import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AgenteModule } from './agente/agente.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DbModule } from './db/db.module.js';
import { ExportacionModule } from './exportacion/exportacion.module.js';
import { EquiposModule } from './equipos/equipos.module.js';
import { LaboratoriosModule } from './laboratorios/laboratorios.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';

// Render usa esta ruta para saber si el servicio está vivo.
@Controller('health')
class HealthController {
  @Get()
  ok() {
    return { status: 'ok' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Límite general por IP; THROTTLE_LIMIT permite subirlo en pruebas automáticas.
    ThrottlerModule.forRoot([
      { ttl: 60_000, limit: Number(process.env.THROTTLE_LIMIT ?? 100) },
    ]),
    DbModule,
    AuthModule,
    LaboratoriosModule,
    EquiposModule,
    ExportacionModule,
    AgenteModule,
    UsuariosModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { LaboratoriosModule } from '../laboratorios/laboratorios.module.js';
import { AgenteController, RegistroAutomaticoController } from './agente.controller.js';
import { AgenteService } from './agente.service.js';
import { LabTokenGuard } from './lab-token.guard.js';
import { TokensService } from './tokens.service.js';

@Module({
  imports: [LaboratoriosModule],
  controllers: [AgenteController, RegistroAutomaticoController],
  providers: [AgenteService, TokensService, LabTokenGuard],
})
export class AgenteModule {}

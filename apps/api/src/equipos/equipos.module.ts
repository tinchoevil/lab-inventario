import { Module } from '@nestjs/common';
import { LaboratoriosModule } from '../laboratorios/laboratorios.module.js';
import { EquiposController } from './equipos.controller.js';
import { EquiposService } from './equipos.service.js';

@Module({
  imports: [LaboratoriosModule],
  controllers: [EquiposController],
  providers: [EquiposService],
})
export class EquiposModule {}

import { Module } from '@nestjs/common';
import { LaboratoriosController } from './laboratorios.controller.js';
import { LaboratoriosService } from './laboratorios.service.js';

@Module({
  controllers: [LaboratoriosController],
  providers: [LaboratoriosService],
  exports: [LaboratoriosService],
})
export class LaboratoriosModule {}

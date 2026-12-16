import { Module } from '@nestjs/common';
import { LaboratoriosModule } from '../laboratorios/laboratorios.module.js';
import { ExportacionController } from './exportacion.controller.js';
import { ExportacionService } from './exportacion.service.js';

@Module({
  imports: [LaboratoriosModule],
  controllers: [ExportacionController],
  providers: [ExportacionService],
})
export class ExportacionModule {}

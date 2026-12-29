import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import {
  AdminCeremoniesController,
  PublicCeremonyController,
} from './ceremonies.controller';
import { CeremoniesService } from './ceremonies.service';

@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [PublicCeremonyController, AdminCeremoniesController],
  providers: [CeremoniesService],
  exports: [CeremoniesService],
})
export class CeremoniesModule {}

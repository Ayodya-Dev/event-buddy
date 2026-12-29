import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { FilesModule } from '../files/files.module';
import { CeremoniesModule } from '../ceremonies/ceremonies.module';
import { PaymentsModule } from '../payments/payments.module';
import {
  AdminRegistrationsController,
  PublicRegistrationsController,
} from './registrations.controller';
import { RegistrationsService } from './registrations.service';

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    FilesModule,
    CeremoniesModule,
    PaymentsModule,
  ],
  controllers: [PublicRegistrationsController, AdminRegistrationsController],
  providers: [RegistrationsService],
  exports: [RegistrationsService],
})
export class RegistrationsModule {}

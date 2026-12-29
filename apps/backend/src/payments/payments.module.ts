import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { FilesModule } from '../files/files.module';
import {
  AdminPaymentsController,
  PublicPaymentsController,
} from './payments.controller';
import { PaymentsService } from './payments.service';
import { PayHereService } from './payhere.service';

@Module({
  imports: [PrismaModule, AuditModule, FilesModule],
  controllers: [PublicPaymentsController, AdminPaymentsController],
  providers: [PaymentsService, PayHereService],
  exports: [PaymentsService, PayHereService],
})
export class PaymentsModule {}

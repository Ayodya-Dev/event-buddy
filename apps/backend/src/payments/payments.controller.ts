import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request as ExpressRequest } from 'express';
import { PaymentsService } from './payments.service';
import { PayHereNotifyBody, PayHereService } from './payhere.service';
import { ListPaymentsQueryDto, RejectPaymentDto } from './dto/payment.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { Permission } from '../types/permission.enum';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@ApiTags('public/payments')
@Controller({ path: 'public/payments', version: '1' })
export class PublicPaymentsController {
  constructor(private readonly payHere: PayHereService) {}

  @Post('payhere/initiate/:referenceCode')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Create a signed PayHere LKR checkout payload for a registration',
  })
  initiatePayHere(@Param('referenceCode') referenceCode: string) {
    return this.payHere.initiateCheckout(referenceCode);
  }

  @Post('payhere/notify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'PayHere server-to-server webhook callback (notify_url)',
  })
  notifyPayHere(@Req() req: ExpressRequest) {
    // Read raw parsed form/JSON body directly so PayHere's extra form fields
    // bypass strict forbidNonWhitelisted DTO validation.
    return this.payHere.handleNotify((req.body ?? {}) as PayHereNotifyBody);
  }
}

@ApiTags('admin/payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'admin/payments', version: '1' })
export class AdminPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get()
  @RequirePermissions(Permission.PAYMENTS_READ)
  @ApiOperation({ summary: 'List payments and bank transfer receipts' })
  list(
    @Query() query: ListPaymentsQueryDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.payments.list(query, req.user);
  }

  @Post(':id/approve')
  @RequirePermissions(Permission.PAYMENTS_VERIFY)
  @ApiOperation({ summary: 'Approve a bank transfer receipt payment' })
  approve(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.payments.approve(id, req.user.id);
  }

  @Post(':id/reject')
  @RequirePermissions(Permission.PAYMENTS_VERIFY)
  @ApiOperation({ summary: 'Reject a bank transfer receipt payment with reason' })
  reject(
    @Param('id') id: string,
    @Body() dto: RejectPaymentDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.payments.reject(id, dto.reason, req.user.id);
  }
}

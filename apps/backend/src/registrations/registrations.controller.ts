import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Request,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RegistrationsService } from './registrations.service';
import {
  ConfirmPublicReceiptUploadDto,
  ConfirmPublicUploadDto,
  CreateAdminRegistrationDto,
  CreatePublicRegistrationDto,
  InitPublicReceiptUploadDto,
  InitPublicUploadDto,
  ListRegistrationsQueryDto,
  UpdateRegistrationDto,
} from './dto/registration.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { Permission } from '../types/permission.enum';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@ApiTags('public/registrations')
@Controller({ path: 'public/registrations', version: '1' })
export class PublicRegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Post()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Submit a public award registration' })
  create(@Body() dto: CreatePublicRegistrationDto) {
    return this.registrations.createPublic(dto);
  }

  @Post('upload-init')
  @Throttle({ default: { limit: 25, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Init a presigned upload for a bank receipt or custom form file during registration',
  })
  initFormUpload(@Body() dto: InitPublicUploadDto) {
    return this.registrations.initPublicFormUpload(dto);
  }

  @Post('upload-confirm')
  @Throttle({ default: { limit: 25, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Confirm a pre-submit registration file or bank receipt upload',
  })
  confirmFormUpload(@Body() dto: ConfirmPublicUploadDto) {
    return this.registrations.confirmPublicFormUpload(dto);
  }

  @Get(':referenceCode')
  @ApiOperation({ summary: 'Track registration & payment status by reference code' })
  getStatus(@Param('referenceCode') referenceCode: string) {
    return this.registrations.getPublicStatus(referenceCode);
  }

  @Post(':referenceCode/receipt-upload-init')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Get a presigned URL to upload a bank transfer receipt' })
  initReceiptUpload(
    @Param('referenceCode') referenceCode: string,
    @Body() dto: InitPublicReceiptUploadDto,
  ) {
    return this.registrations.initPublicReceiptUpload(referenceCode, dto);
  }

  @Post(':referenceCode/receipt-confirm')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm bank transfer receipt upload and queue for verification' })
  confirmReceiptUpload(
    @Param('referenceCode') referenceCode: string,
    @Body() dto: ConfirmPublicReceiptUploadDto,
  ) {
    return this.registrations.confirmPublicReceiptUpload(referenceCode, dto);
  }
}

@ApiTags('admin/registrations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'admin/registrations', version: '1' })
export class AdminRegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Get()
  @RequirePermissions(Permission.REGISTRATIONS_READ)
  @ApiOperation({ summary: 'List award registrations (worker-scoped unless ADMIN)' })
  list(
    @Query() query: ListRegistrationsQueryDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.registrations.listAdmin(query, req.user);
  }

  @Get('export.csv')
  @RequirePermissions(Permission.REGISTRATIONS_READ)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="registrations.csv"')
  @ApiOperation({ summary: 'Export filtered registrations as Excel-ready CSV' })
  async exportCsv(
    @Query() query: ListRegistrationsQueryDto,
    @Request() req: { user: AuthenticatedUser },
  ): Promise<StreamableFile> {
    const csv = await this.registrations.exportAdminCsv(query, req.user);
    return new StreamableFile(Buffer.from(csv, 'utf-8'));
  }

  @Get(':id')
  @RequirePermissions(Permission.REGISTRATIONS_READ)
  @ApiOperation({ summary: 'Get registration details with payment receipts' })
  findOne(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.registrations.findAdminById(id, req.user);
  }

  @Post()
  @RequirePermissions(Permission.REGISTRATIONS_WRITE)
  @ApiOperation({ summary: 'Create a registration on behalf of an applicant / lead' })
  create(
    @Body() dto: CreateAdminRegistrationDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.registrations.createAdmin(dto, req.user);
  }

  @Post(':id/receipt')
  @RequirePermissions(Permission.REGISTRATIONS_WRITE)
  @ApiOperation({ summary: 'Attach an uploaded bank transfer receipt to a registration' })
  attachReceipt(
    @Param('id') id: string,
    @Body() dto: ConfirmPublicReceiptUploadDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.registrations.attachAdminReceipt(id, dto, req.user);
  }

  @Patch(':id')
  @RequirePermissions(Permission.REGISTRATIONS_WRITE)
  @ApiOperation({ summary: 'Update a registration' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateRegistrationDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.registrations.updateAdmin(id, dto, req.user);
  }
}

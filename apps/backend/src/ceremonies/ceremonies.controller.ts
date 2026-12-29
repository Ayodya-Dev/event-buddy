import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CeremoniesService } from './ceremonies.service';
import { CreateCeremonyDto, UpdateCeremonyDto } from './dto/ceremony.dto';
import { CreatePackageDto, UpdatePackageDto } from './dto/package.dto';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
} from './dto/bank-account.dto';
import {
  CreateFormFieldDto,
  ReorderFormFieldsDto,
  UpdateFormFieldDto,
} from './dto/form-field.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { Permission } from '../types/permission.enum';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@ApiTags('public/ceremony')
@Controller({ path: 'public/ceremony', version: '1' })
export class PublicCeremonyController {
  constructor(private readonly ceremonies: CeremoniesService) {}

  @Get('active')
  @ApiOperation({
    summary:
      'Get active ceremony, its active award packages, bank details, and PayHere availability',
  })
  getActive() {
    return this.ceremonies.getPublicActiveContext();
  }
}

@ApiTags('admin/ceremonies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'admin', version: '1' })
export class AdminCeremoniesController {
  constructor(private readonly ceremonies: CeremoniesService) {}

  @Get('ceremonies')
  @RequirePermissions(Permission.CEREMONIES_READ)
  @ApiOperation({ summary: 'List all ceremonies with packages and counts' })
  listCeremonies() {
    return this.ceremonies.listCeremonies();
  }

  @Get('ceremonies/:id')
  @RequirePermissions(Permission.CEREMONIES_READ)
  @ApiOperation({ summary: 'Get one ceremony by id' })
  getCeremony(@Param('id') id: string) {
    return this.ceremonies.getCeremonyById(id);
  }

  @Post('ceremonies')
  @RequirePermissions(Permission.CEREMONIES_WRITE)
  @ApiOperation({ summary: 'Create a ceremony edition' })
  createCeremony(
    @Body() dto: CreateCeremonyDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.createCeremony(dto, req.user.id);
  }

  @Patch('ceremonies/:id')
  @RequirePermissions(Permission.CEREMONIES_WRITE)
  @ApiOperation({ summary: 'Update a ceremony edition' })
  updateCeremony(
    @Param('id') id: string,
    @Body() dto: UpdateCeremonyDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.updateCeremony(id, dto, req.user.id);
  }

  @Get('packages')
  @RequirePermissions(Permission.PACKAGES_READ)
  @ApiOperation({ summary: 'List award packages (optionally by ceremony)' })
  listPackages(@Query('ceremonyId') ceremonyId?: string) {
    return this.ceremonies.listPackages(ceremonyId);
  }

  @Post('packages')
  @RequirePermissions(Permission.PACKAGES_WRITE)
  @ApiOperation({ summary: 'Create an award package' })
  createPackage(
    @Body() dto: CreatePackageDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.createPackage(dto, req.user.id);
  }

  @Patch('packages/:id')
  @RequirePermissions(Permission.PACKAGES_WRITE)
  @ApiOperation({ summary: 'Update an award package' })
  updatePackage(
    @Param('id') id: string,
    @Body() dto: UpdatePackageDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.updatePackage(id, dto, req.user.id);
  }

  @Delete('packages/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.PACKAGES_WRITE)
  @ApiOperation({ summary: 'Soft-delete an award package' })
  deletePackage(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.deletePackage(id, req.user.id);
  }

  @Get('bank-accounts')
  @RequirePermissions(Permission.SETTINGS_READ)
  @ApiOperation({ summary: 'List bank accounts configured for bank transfers' })
  listBankAccounts() {
    return this.ceremonies.listBankAccounts();
  }

  @Post('bank-accounts')
  @RequirePermissions(Permission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Create a bank account for manual transfers' })
  createBankAccount(
    @Body() dto: CreateBankAccountDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.createBankAccount(dto, req.user.id);
  }

  @Patch('bank-accounts/:id')
  @RequirePermissions(Permission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Update a bank account' })
  updateBankAccount(
    @Param('id') id: string,
    @Body() dto: UpdateBankAccountDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.updateBankAccount(id, dto, req.user.id);
  }

  @Delete('bank-accounts/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Delete a bank account' })
  deleteBankAccount(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.deleteBankAccount(id, req.user.id);
  }

  @Get('settings/payment-status')
  @RequirePermissions(Permission.SETTINGS_READ)
  @ApiOperation({ summary: 'Get PayHere gateway configuration status' })
  getPaymentSettingsStatus() {
    return this.ceremonies.getPaymentSettingsStatus();
  }

  @Get('ceremonies/:ceremonyId/form-fields')
  @RequirePermissions(Permission.CEREMONIES_READ)
  @ApiOperation({ summary: 'List custom registration form questions for a ceremony' })
  listFormFields(@Param('ceremonyId') ceremonyId: string) {
    return this.ceremonies.listFormFields(ceremonyId);
  }

  @Post('ceremonies/:ceremonyId/form-fields')
  @RequirePermissions(Permission.CEREMONIES_WRITE)
  @ApiOperation({ summary: 'Add a bilingual custom registration question to a ceremony' })
  createFormField(
    @Param('ceremonyId') ceremonyId: string,
    @Body() dto: CreateFormFieldDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.createFormField(ceremonyId, dto, req.user.id);
  }

  @Patch('form-fields/:id')
  @RequirePermissions(Permission.CEREMONIES_WRITE)
  @ApiOperation({ summary: 'Update a custom registration question' })
  updateFormField(
    @Param('id') id: string,
    @Body() dto: UpdateFormFieldDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.updateFormField(id, dto, req.user.id);
  }

  @Delete('form-fields/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.CEREMONIES_WRITE)
  @ApiOperation({ summary: 'Delete a custom registration question' })
  deleteFormField(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.deleteFormField(id, req.user.id);
  }

  @Post('ceremonies/:ceremonyId/form-fields/reorder')
  @RequirePermissions(Permission.CEREMONIES_WRITE)
  @ApiOperation({ summary: 'Reorder custom registration form questions' })
  reorderFormFields(
    @Param('ceremonyId') ceremonyId: string,
    @Body() dto: ReorderFormFieldsDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.ceremonies.reorderFormFields(
      ceremonyId,
      dto.fieldIds,
      req.user.id,
    );
  }
}

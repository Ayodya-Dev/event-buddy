import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Request,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { LeadsService } from './leads.service';
import {
  AddLeadActivityDto,
  CheckDuplicateLeadQueryDto,
  CreateLeadDto,
  ListLeadsQueryDto,
  UpdateLeadDto,
} from './dto/lead.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/decorators/require-permissions.decorator';
import { Permission } from '../types/permission.enum';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@ApiTags('public/leads')
@Controller({ path: 'public/leads', version: '1' })
export class PublicLeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get(':token')
  @ApiOperation({
    summary: 'Get pre-fill details for a personalized WhatsApp registration link',
  })
  getPrefill(@Param('token') token: string) {
    return this.leads.getPublicLeadPrefill(token);
  }
}

@ApiTags('admin/leads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'admin/leads', version: '1' })
export class AdminLeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  @RequirePermissions(Permission.LEADS_READ)
  @ApiOperation({
    summary:
      'List leads & follow-ups (automatically scoped to caller for WORKER role)',
  })
  list(
    @Query() query: ListLeadsQueryDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.leads.list(query, req.user);
  }

  @Get('check-duplicate')
  @RequirePermissions(Permission.LEADS_READ)
  @ApiOperation({ summary: 'Check if a phone number already exists as a lead' })
  checkDuplicate(@Query() query: CheckDuplicateLeadQueryDto) {
    return this.leads.checkDuplicate(query);
  }

  @Get('export.csv')
  @RequirePermissions(Permission.LEADS_READ)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="leads.csv"')
  @ApiOperation({ summary: 'Export filtered leads as Excel-ready CSV' })
  async exportCsv(
    @Query() query: ListLeadsQueryDto,
    @Request() req: { user: AuthenticatedUser },
  ): Promise<StreamableFile> {
    const csv = await this.leads.exportCsv(query, req.user);
    return new StreamableFile(Buffer.from(csv, 'utf-8'));
  }

  @Get(':id')
  @RequirePermissions(Permission.LEADS_READ)
  @ApiOperation({ summary: 'Get one lead with activity timeline' })
  findOne(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.leads.findById(id, req.user);
  }

  @Post()
  @RequirePermissions(Permission.LEADS_WRITE)
  @ApiOperation({ summary: 'Create a new lead' })
  create(
    @Body() dto: CreateLeadDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.leads.create(dto, req.user);
  }

  @Patch(':id')
  @RequirePermissions(Permission.LEADS_WRITE)
  @ApiOperation({ summary: 'Update a lead' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.leads.update(id, dto, req.user);
  }

  @Post(':id/activities')
  @RequirePermissions(Permission.LEADS_WRITE)
  @ApiOperation({
    summary: 'Log a follow-up call/WhatsApp/note and optionally update status',
  })
  addActivity(
    @Param('id') id: string,
    @Body() dto: AddLeadActivityDto,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.leads.addActivity(id, dto, req.user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(Permission.LEADS_WRITE)
  @ApiOperation({ summary: 'Soft-delete a lead' })
  remove(
    @Param('id') id: string,
    @Request() req: { user: AuthenticatedUser },
  ) {
    return this.leads.remove(id, req.user);
  }
}

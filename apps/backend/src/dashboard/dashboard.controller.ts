import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@ApiTags('admin/dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller({ path: 'admin/dashboard', version: '1' })
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary:
      'Get operational dashboard KPIs, callbacks due, and per-worker performance breakdown',
  })
  getSummary(
    @Request() req: { user: AuthenticatedUser },
    @Query('ceremonyId') ceremonyId?: string,
  ) {
    return this.dashboard.getSummary(req.user, ceremonyId);
  }
}

import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import { AccountAction } from '@/modules/Accounts/Accounts.types';
import { DashboardOverviewQueryDto } from './DashboardOverview.dto';
import { DashboardOverviewService } from './DashboardOverview.service';

@ApiTags('Dashboard')
@Controller('dashboard/overview')
@ApiCommonHeaders()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class DashboardOverviewController {
  constructor(
    private readonly dashboardOverviewService: DashboardOverviewService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @RequirePermission(AccountAction.VIEW, AbilitySubject.Account)
  @ApiOperation({
    summary:
      'Get aggregated financial overview dashboard payload (1-hour Redis cache)',
  })
  @ApiResponse({
    status: 200,
    description: 'Aggregated dashboard reports with cache metadata.',
  })
  getOverview(@Query() query: DashboardOverviewQueryDto) {
    return this.dashboardOverviewService.getOverview(query);
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '@liaoliaots/nestjs-redis';
import { ClsService } from 'nestjs-cls';
import { AccountingBasis } from '@/common/types/AccountingBasis';
import { AccountsApplication } from '@/modules/Accounts/AccountsApplication.service';
import { ARAgingSummaryApplication } from '@/modules/FinancialStatements/modules/ARAgingSummary/ARAgingSummaryApplication';
import { APAgingSummaryApplication } from '@/modules/FinancialStatements/modules/APAgingSummary/APAgingSummaryApplication';
import { CashflowSheetApplication } from '@/modules/FinancialStatements/modules/CashFlowStatement/CashflowSheetApplication';
import { ProfitLossSheetApplication } from '@/modules/FinancialStatements/modules/ProfitLossSheet/ProfitLossSheetApplication';
import { BalanceSheetApplication } from '@/modules/FinancialStatements/modules/BalanceSheet/BalanceSheetApplication';
import { GeneralLedgerApplication } from '@/modules/FinancialStatements/modules/GeneralLedger/GeneralLedgerApplication';
import { DashboardOverviewQueryDto } from './DashboardOverview.dto';

export const DASHBOARD_OVERVIEW_CACHE_TTL_SECONDS = 3600;

export interface DashboardOverviewPayload {
  updatedAt: string;
  cached: boolean;
  accounts: unknown;
  arAging: unknown;
  apAging: unknown;
  cashflow: unknown;
  pnl: unknown;
  balanceSheet: unknown;
  cashGl: unknown;
}

type CachedDashboardOverview = Omit<DashboardOverviewPayload, 'cached'>;

@Injectable()
export class DashboardOverviewService {
  private readonly logger = new Logger(DashboardOverviewService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly clsService: ClsService,
    private readonly accountsApplication: AccountsApplication,
    private readonly arAgingSummaryApp: ARAgingSummaryApplication,
    private readonly apAgingSummaryApp: APAgingSummaryApplication,
    private readonly cashflowSheetApp: CashflowSheetApplication,
    private readonly profitLossSheetApp: ProfitLossSheetApplication,
    private readonly balanceSheetApp: BalanceSheetApplication,
    private readonly generalLedgerApp: GeneralLedgerApplication,
  ) {}

  public async getOverview(
    query: DashboardOverviewQueryDto,
  ): Promise<DashboardOverviewPayload> {
    const organizationId =
      this.clsService.get<string>('organizationId') || 'default';
    const basis = query.basis ?? AccountingBasis.Cash;
    const cacheKey = this.buildCacheKey(
      organizationId,
      query.fromDate,
      query.toDate,
      query.asDate,
      basis,
    );

    if (!query.refresh) {
      const cached = await this.readCache(cacheKey);
      if (cached) {
        return { ...cached, cached: true };
      }
    }

    const [accounts, arAging, apAging, cashflow, pnl, balanceSheet] =
      await Promise.all([
        this.accountsApplication.getAccounts({} as any),
        this.arAgingSummaryApp.sheet({ asDate: query.asDate } as any),
        this.apAgingSummaryApp.sheet({ asDate: query.asDate } as any),
        this.cashflowSheetApp.sheet({
          fromDate: query.fromDate,
          toDate: query.toDate,
          displayColumnsType: 'date_periods',
          displayColumnsBy: 'month',
        } as any),
        this.profitLossSheetApp.sheet({
          fromDate: query.fromDate,
          toDate: query.toDate,
          basis,
          displayColumnsType: 'date_periods',
          displayColumnsBy: 'month',
        } as any),
        this.balanceSheetApp.sheet({
          fromDate: '2020-01-01',
          toDate: query.asDate,
          basis,
        } as any),
      ]);

    const cashAccountIds = (accounts?.accounts ?? [])
      .filter((a: any) => a.accountType === 'bank' || a.accountType === 'cash')
      .map((a: any) => Number(a.id))
      .filter((id: number) => Number.isFinite(id));

    const cashGl =
      cashAccountIds.length > 0
        ? await this.generalLedgerApp.sheet({
            fromDate: query.fromDate,
            toDate: query.toDate,
            accountsIds: cashAccountIds,
          } as any)
        : { data: [] };

    const fresh: CachedDashboardOverview = {
      updatedAt: new Date().toISOString(),
      accounts,
      arAging,
      apAging,
      cashflow,
      pnl,
      balanceSheet,
      cashGl,
    };

    await this.writeCache(cacheKey, fresh);

    return { ...fresh, cached: false };
  }

  private buildCacheKey(
    organizationId: string,
    fromDate: string,
    toDate: string,
    asDate: string,
    basis: AccountingBasis,
  ): string {
    return `dashboard:overview:v1:${organizationId}:${fromDate}:${toDate}:${asDate}:${basis}`;
  }

  private async readCache(
    key: string,
  ): Promise<CachedDashboardOverview | null> {
    try {
      const client = this.redisService.getOrThrow();
      const raw = await client.get(key);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw) as CachedDashboardOverview;
    } catch (error) {
      this.logger.warn(
        `Failed to read dashboard overview cache (${key}): ${error?.message}`,
      );
      return null;
    }
  }

  private async writeCache(
    key: string,
    payload: CachedDashboardOverview,
  ): Promise<void> {
    try {
      const client = this.redisService.getOrThrow();
      await client.set(
        key,
        JSON.stringify(payload),
        'EX',
        DASHBOARD_OVERVIEW_CACHE_TTL_SECONDS,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to write dashboard overview cache (${key}): ${error?.message}`,
      );
    }
  }
}

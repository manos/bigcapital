import { AccountingBasis } from '@/common/types/AccountingBasis';
import {
  DASHBOARD_OVERVIEW_CACHE_TTL_SECONDS,
  DashboardOverviewService,
} from './DashboardOverview.service';

describe('DashboardOverviewService', () => {
  const baseQuery = {
    fromDate: '2026-01-01',
    toDate: '2026-12-31',
    asDate: '2026-11-29',
    basis: AccountingBasis.Cash,
  };

  const createFixture = () => {
    const store = new Map<string, string>();
    const redisClient = {
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      set: jest.fn(async (key: string, value: string) => {
        store.set(key, value);
        return 'OK';
      }),
    };
    const redisService: any = {
      getOrThrow: jest.fn(() => redisClient),
    };
    const clsService: any = {
      get: jest.fn((key: string) =>
        key === 'organizationId' ? 'org-rc' : undefined,
      ),
    };
    const accountsApplication: any = {
      getAccounts: jest.fn().mockResolvedValue({
        accounts: [
          { id: 10, name: 'Mercury Checking', accountType: 'bank' },
          { id: 11, name: 'Amex Platinum', accountType: 'credit-card' },
        ],
      }),
    };
    const arAgingSummaryApp: any = {
      sheet: jest.fn().mockResolvedValue({ data: { total: {} } }),
    };
    const apAgingSummaryApp: any = {
      sheet: jest.fn().mockResolvedValue({ data: { total: {} } }),
    };
    const cashflowSheetApp: any = {
      sheet: jest.fn().mockResolvedValue({ data: [] }),
    };
    const profitLossSheetApp: any = {
      sheet: jest.fn().mockResolvedValue({ data: [] }),
    };
    const balanceSheetApp: any = {
      sheet: jest.fn().mockResolvedValue({ data: [] }),
    };
    const generalLedgerApp: any = {
      sheet: jest.fn().mockResolvedValue({ data: [] }),
    };

    const service = new DashboardOverviewService(
      redisService,
      clsService,
      accountsApplication,
      arAgingSummaryApp,
      apAgingSummaryApp,
      cashflowSheetApp,
      profitLossSheetApp,
      balanceSheetApp,
      generalLedgerApp,
    );

    return {
      service,
      store,
      redisClient,
      accountsApplication,
      generalLedgerApp,
    };
  };

  it('computes reports on cache miss, stores in Redis for 1 hour, and serves subsequent calls from Redis', async () => {
    const { service, redisClient, accountsApplication, generalLedgerApp } =
      createFixture();

    const first = await service.getOverview(baseQuery);
    expect(first.cached).toBe(false);
    expect(first.updatedAt).toBeTruthy();
    expect(accountsApplication.getAccounts).toHaveBeenCalledTimes(1);
    expect(generalLedgerApp.sheet).toHaveBeenCalledWith(
      expect.objectContaining({ accountsIds: [10] }),
    );
    expect(redisClient.set).toHaveBeenCalledWith(
      'dashboard:overview:v1:org-rc:2026-01-01:2026-12-31:2026-11-29:cash',
      expect.any(String),
      'EX',
      DASHBOARD_OVERVIEW_CACHE_TTL_SECONDS,
    );

    const second = await service.getOverview(baseQuery);
    expect(second.cached).toBe(true);
    expect(second.updatedAt).toBe(first.updatedAt);
    expect(accountsApplication.getAccounts).toHaveBeenCalledTimes(1);
  });

  it('bypasses Redis and overwrites cache when refresh is true', async () => {
    const { service, redisClient, accountsApplication } = createFixture();

    await service.getOverview(baseQuery);
    expect(accountsApplication.getAccounts).toHaveBeenCalledTimes(1);

    const refreshed = await service.getOverview({
      ...baseQuery,
      refresh: true,
    });
    expect(refreshed.cached).toBe(false);
    expect(accountsApplication.getAccounts).toHaveBeenCalledTimes(2);
    expect(redisClient.set).toHaveBeenCalledTimes(2);
  });

  it('falls back gracefully when Redis is unavailable', async () => {
    const { service, redisClient, accountsApplication } = createFixture();
    redisClient.get.mockRejectedValueOnce(new Error('redis down'));
    redisClient.set.mockRejectedValueOnce(new Error('redis down'));

    const result = await service.getOverview(baseQuery);
    expect(result.cached).toBe(false);
    expect(accountsApplication.getAccounts).toHaveBeenCalledTimes(1);
  });
});

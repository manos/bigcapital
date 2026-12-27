import { ConfigService } from '@nestjs/config';
import { LocalStorageProvider } from '@/modules/Storage/LocalStorageProvider';
import { GetWorkspacesService } from './GetWorkspaces.service';

describe('GetWorkspacesService', () => {
  it('generates workspace logoUri via StorageProvider in local mode', async () => {
    const memberships = [
      {
        tenantId: 1,
        tenant: {
          id: 1,
          organizationId: 'org-1',
          isReady: true,
          isBuildRunning: false,
          isDeleting: false,
          isActive: true,
          metadata: {
            name: 'Acme Co',
            logoKey: 'org-1/logo-uuid',
          },
        },
      },
      {
        tenantId: 2,
        tenant: {
          id: 2,
          organizationId: 'org-2',
          isReady: true,
          isBuildRunning: false,
          isDeleting: false,
          isActive: true,
          metadata: {
            name: 'No Logo Co',
            logoKey: null,
          },
        },
      },
    ];

    const userTenantModel = {
      query: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          withGraphFetched: jest.fn().mockResolvedValue(memberships),
        }),
      }),
    };
    const systemUserModel = {
      query: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            first: jest.fn().mockResolvedValue({ defaultTenantId: 1 }),
          }),
        }),
      }),
    };
    const transformer = {
      transform: jest
        .fn()
        .mockImplementation((_items, _tx, options) => Promise.resolve(options)),
    };
    const storageProvider = new LocalStorageProvider(
      new ConfigService({
        app: { baseUrl: 'https://books.example.com' },
        jwt: { secret: 'workspace-test-secret' },
        storage: { provider: 'local', localPath: '/tmp/unused' },
      }),
    );
    const workspacesFinancials = {
      getTotals: jest.fn().mockResolvedValue(new Map()),
    };

    const service = new GetWorkspacesService(
      userTenantModel as any,
      systemUserModel as any,
      transformer as any,
      storageProvider,
      workspacesFinancials as any,
    );

    const result: any = await service.getWorkspaces(10);
    expect(result.logoUris['org-1']).toMatch(
      /^https:\/\/books\.example\.com\/api\/storage\/local\/org-1\/logo-uuid\?expires=\d+&sig=[0-9a-f]+$/,
    );
    expect(result.logoUris['org-2']).toBeUndefined();
  });

  it('skips failing logo keys without failing the workspace list', async () => {
    const memberships = [
      {
        tenantId: 1,
        tenant: {
          id: 1,
          organizationId: 'org-1',
          isReady: false,
          metadata: { logoKey: 'org-1/logo' },
        },
      },
    ];
    const userTenantModel = {
      query: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnValue({
          withGraphFetched: jest.fn().mockResolvedValue(memberships),
        }),
      }),
    };
    const systemUserModel = {
      query: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnValue({
            first: jest.fn().mockResolvedValue({ defaultTenantId: 1 }),
          }),
        }),
      }),
    };
    const transformer = {
      transform: jest
        .fn()
        .mockImplementation((_items, _tx, options) => Promise.resolve(options)),
    };
    const storageProvider = {
      getPresignedUrl: jest.fn().mockRejectedValue(new Error('Storage error')),
    };

    const service = new GetWorkspacesService(
      userTenantModel as any,
      systemUserModel as any,
      transformer as any,
      storageProvider as any,
      { getTotals: jest.fn() } as any,
    );

    const result: any = await service.getWorkspaces(10);
    expect(result.logoUris).toEqual({});
  });
});

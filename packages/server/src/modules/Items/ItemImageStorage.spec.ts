import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ConfigService } from '@nestjs/config';
jest.mock('./ItemImageProcessor', () => ({
  ItemImageProcessor: jest.fn(),
}));
import { LocalStorageProvider } from '../Storage/LocalStorageProvider';
import { AddItemImagesService } from './AddItemImages.service';
import { DeleteItemService } from './DeleteItem.service';
import { DeleteItemImageService } from './DeleteItemImage.service';
import { GetItemService } from './GetItem.service';
import { GetItemsService } from './GetItems.service';

describe('Items image services with StorageProvider', () => {
  let tempDir: string;
  let storageProvider: LocalStorageProvider;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bigcapital-items-local-'));
    storageProvider = new LocalStorageProvider(
      new ConfigService({
        app: { baseUrl: 'https://books.example.com' },
        jwt: { secret: 'items-test-secret' },
        storage: { provider: 'local', localPath: tempDir },
      }),
    );
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('AddItemImagesService.withPresignedUrls resolves signed local URLs', async () => {
    const service = new AddItemImagesService(
      null as any,
      null as any,
      null as any,
      storageProvider,
      null as any,
      null as any,
      null as any,
      null as any,
    );

    const result = await service.withPresignedUrls([
      {
        id: 1,
        key: 'org-1/items/1/a.jpg',
        thumbnailKey: 'org-1/items/1/a-thumb.jpg',
      } as any,
    ]);

    expect(result[0].imageUri).toContain(
      'https://books.example.com/api/storage/local/org-1/items/1/a.jpg?',
    );
    expect(result[0].thumbnailUri).toContain(
      'https://books.example.com/api/storage/local/org-1/items/1/a-thumb.jpg?',
    );
  });

  it('GetItemService and GetItemsService resolve presigned URLs via StorageProvider', async () => {
    const item = {
      id: 7,
      pictureUri: 'org-1/items/7/cover.jpg',
      images: [
        {
          key: 'org-1/items/7/cover.jpg',
          thumbnailKey: 'org-1/items/7/cover-thumb.jpg',
        },
      ],
    };
    const itemQuery: any = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockReturnThis(),
      throwIfNotFound: jest.fn().mockResolvedValue(item),
    };
    const getItemService = new GetItemService(
      jest.fn().mockReturnValue({ query: () => itemQuery }) as any,
      { emitAsync: jest.fn() } as any,
      {
        transform: jest
          .fn()
          .mockImplementation((_data, _tx, opts) => Promise.resolve(opts)),
      } as any,
      null as any,
      storageProvider,
    );

    const itemResult = await getItemService.getItem(7);
    expect(itemResult.imageUrls['org-1/items/7/cover.jpg']).toContain(
      '/api/storage/local/org-1/items/7/cover.jpg?',
    );
    expect(itemResult.imageUrls['org-1/items/7/cover-thumb.jpg']).toContain(
      '/api/storage/local/org-1/items/7/cover-thumb.jpg?',
    );

    const itemsQuery: any = {
      onBuild: jest.fn().mockReturnThis(),
      pagination: jest.fn().mockResolvedValue({
        results: [item],
        pagination: { page: 1, pageSize: 12, total: 1 },
      }),
    };
    const getItemsService = new GetItemsService(
      {
        parseStringifiedFilter: (f: any) => f,
        dynamicList: jest.fn().mockResolvedValue({
          buildQuery: () => jest.fn(),
          getResponseMeta: () => ({}),
        }),
      } as any,
      {
        transform: jest
          .fn()
          .mockImplementation((_data, _tx, opts) => Promise.resolve(opts)),
      } as any,
      storageProvider,
      jest.fn().mockReturnValue({ query: () => itemsQuery }) as any,
    );

    const listResult: any = await getItemsService.getItems({});
    expect(listResult.data.imageUrls['org-1/items/7/cover.jpg']).toContain(
      '/api/storage/local/org-1/items/7/cover.jpg?',
    );
  });

  it('DeleteItemService and DeleteItemImageService delete stored files via StorageProvider', async () => {
    const key = 'org-1/items/9/img.jpg';
    const thumbKey = 'org-1/items/9/img-thumb.jpg';
    await storageProvider.uploadObject({ key, body: Buffer.from('img') });
    await storageProvider.uploadObject({
      key: thumbKey,
      body: Buffer.from('thumb'),
    });

    const deleteItemService = new DeleteItemService(
      { emitAsync: jest.fn() } as any,
      { withTransaction: async (fn: any) => fn({}) } as any,
      storageProvider,
      jest.fn().mockReturnValue({
        query: () => ({
          findOne: () => ({ throwIfNotFound: async () => ({ id: 9 }) }),
          findById: () => ({ deleteIfNoRelations: async () => 1 }),
        }),
      }) as any,
      jest.fn().mockReturnValue({
        query: () => ({
          where: () => {
            const chain: any = [{ key, thumbnailKey: thumbKey }];
            chain.delete = async () => 1;
            return chain;
          },
        }),
      }) as any,
    );

    await deleteItemService.deleteItem(9);
    expect(fs.existsSync(path.join(tempDir, key))).toBe(false);
    expect(fs.existsSync(path.join(tempDir, thumbKey))).toBe(false);

    // Now verify DeleteItemImageService deletes image + thumbnail
    await storageProvider.uploadObject({ key, body: Buffer.from('img2') });
    await storageProvider.uploadObject({
      key: thumbKey,
      body: Buffer.from('thumb2'),
    });

    const deleteItemImageService = new DeleteItemImageService(
      { emitAsync: jest.fn() } as any,
      { withTransaction: async (fn: any) => fn({}) } as any,
      storageProvider,
      { syncItemPictureUri: async () => [] } as any,
      jest.fn().mockReturnValue({
        query: () => ({
          findById: () => ({
            forUpdate: () => ({ throwIfNotFound: async () => ({ id: 9 }) }),
          }),
        }),
      }) as any,
      jest.fn().mockReturnValue({
        query: () => ({
          findOne: async () => ({ id: 1, key, thumbnailKey: thumbKey }),
          findById: () => ({ delete: async () => 1 }),
        }),
      }) as any,
    );

    await deleteItemImageService.deleteItemImage(9, 1);
    expect(fs.existsSync(path.join(tempDir, key))).toBe(false);
    expect(fs.existsSync(path.join(tempDir, thumbKey))).toBe(false);
  });
});

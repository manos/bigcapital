import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { SerializeInterceptor } from '@/common/interceptors/serialize.interceptor';
import { IS_PUBLIC_ROUTE } from '@/modules/Auth/Auth.constants';
import { LocalStorageController } from './LocalStorage.controller';
import { LocalStorageProvider } from './LocalStorageProvider';
import { STORAGE_PROVIDER, StorageModule } from './Storage.module';

describe('LocalStorageController', () => {
  let tempDir: string;
  let app: INestApplication;
  let provider: LocalStorageProvider;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bigcapital-ctrl-local-'));
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              app: { baseUrl: 'http://localhost:3000' },
              jwt: { secret: 'ctrl-test-secret' },
              storage: { provider: 'local', localPath: tempDir },
            }),
          ],
        }),
        StorageModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('/api');
    app.useGlobalInterceptors(new SerializeInterceptor(app.get(Reflector)));
    await app.init();

    provider = moduleRef.get(STORAGE_PROVIDER);
  });

  afterEach(async () => {
    await app.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('is marked as a PublicRoute so global auth/tenancy guards allow signed URLs', () => {
    const isPublic = Reflect.getMetadata(
      IS_PUBLIC_ROUTE,
      LocalStorageController,
    );
    expect(isPublic).toBe(true);
  });

  it('serves a valid signed file with Content-Type, Content-Length, and Content-Disposition', async () => {
    const key = 'org-1/550e8400-e29b-41d4-a716-446655440000';
    const content = Buffer.from('PNG_DATA_HERE');
    await provider.uploadObject({
      key,
      body: content,
      contentType: 'image/png',
    });

    const signedUrl = await provider.getPresignedUrl(key, {
      expiresIn: 300,
      inline: false,
      filename: 'company "logo"\r\n.png',
    });
    const parsed = new URL(signedUrl);

    const res = await request(app.getHttpServer())
      .get(`${parsed.pathname}${parsed.search}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('image/png');
    expect(res.headers['content-length']).toBe(String(content.length));
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.headers['content-disposition']).not.toMatch(/[\r\n]/);
    expect(Buffer.from(res.body)).toEqual(content);
  });

  it('returns 403 on bad signature, expired signature, or path traversal', async () => {
    const key = 'org-1/doc-1';
    await provider.uploadObject({
      key,
      body: Buffer.from('secret'),
      contentType: 'text/plain',
    });

    const signedUrl = await provider.getPresignedUrl(key, { expiresIn: 300 });
    const parsed = new URL(signedUrl);
    const expires = parsed.searchParams.get('expires')!;
    const sig = parsed.searchParams.get('sig')!;

    // Bad signature
    await request(app.getHttpServer())
      .get(`${parsed.pathname}?expires=${expires}&sig=deadbeef`)
      .expect(403);

    // Expired URL
    const pastExpires = String(Math.floor(Date.now() / 1000) - 60);
    await request(app.getHttpServer())
      .get(`${parsed.pathname}?expires=${pastExpires}&sig=${sig}`)
      .expect(403);

    // Encoded path traversal
    await request(app.getHttpServer())
      .get(
        `/api/storage/local/org-1/..%2F..%2Fetc%2Fpasswd?expires=${expires}&sig=${sig}`,
      )
      .expect(403);
  });

  it('returns 404 when a validly signed file does not exist on disk', async () => {
    const signedUrl = await provider.getPresignedUrl('org-1/missing-file', {
      expiresIn: 300,
    });
    const parsed = new URL(signedUrl);

    await request(app.getHttpServer())
      .get(`${parsed.pathname}${parsed.search}`)
      .expect(404);
  });

  it('returns 404 on /api/storage/local/* when STORAGE_PROVIDER=s3', async () => {
    const s3ModuleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              storage: { provider: 's3' },
              s3: { region: 'us-east-1', bucket: 'test-bucket' },
            }),
          ],
        }),
        StorageModule,
      ],
    }).compile();

    const s3App = s3ModuleRef.createNestApplication();
    s3App.setGlobalPrefix('/api');
    await s3App.init();

    try {
      await request(s3App.getHttpServer())
        .get('/api/storage/local/org-1/file?expires=9999999999&sig=abc')
        .expect(404);
    } finally {
      await s3App.close();
    }
  });
});

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { DECORATORS } from '@nestjs/swagger/dist/constants';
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

  it('is marked as PublicRoute and excluded from Swagger/OpenAPI', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_ROUTE, LocalStorageController)).toBe(
      true,
    );
    expect(
      Reflect.getMetadata(
        DECORATORS.API_EXCLUDE_CONTROLLER,
        LocalStorageController,
      ),
    ).toEqual([true]);
  });

  it('serves a valid signed file with CSP sandbox, Content-Type, Content-Length, and RFC 5987 Content-Disposition', async () => {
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
      filename: 'company\'s (logo)!*"\r\n.png',
    });
    const parsed = new URL(signedUrl);

    const res = await request(app.getHttpServer())
      .get(`${parsed.pathname}${parsed.search}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('image/png');
    expect(res.headers['content-length']).toBe(String(content.length));
    expect(res.headers['content-security-policy']).toBe(
      "sandbox; default-src 'none'",
    );
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.headers['content-disposition']).toContain(
      "filename*=UTF-8''company%27s%20%28logo%29%21%2A%22.png",
    );
    expect(res.headers['content-disposition']).not.toMatch(/[\r\n]/);
    expect(Buffer.from(res.body)).toEqual(content);
  });

  it('allows inline only for safe raster/PDF types and forces attachment for active types like SVG/HTML', async () => {
    await provider.uploadObject({
      key: 'org-1/safe.pdf',
      body: Buffer.from('%PDF-1.4 safe'),
      contentType: 'application/pdf',
    });
    const pdfUrl = new URL(
      await provider.getPresignedUrl('org-1/safe.pdf', { inline: true }),
    );
    const pdfRes = await request(app.getHttpServer())
      .get(`${pdfUrl.pathname}${pdfUrl.search}`)
      .expect(200);
    expect(pdfRes.headers['content-disposition']).toBe('inline');
    expect(pdfRes.headers['content-security-policy']).toBe(
      "sandbox; default-src 'none'",
    );

    // SVG requested inline must be forced to attachment
    await provider.uploadObject({
      key: 'org-1/xss.svg',
      body: Buffer.from('<svg onload="alert(1)"/>'),
      contentType: 'image/svg+xml',
    });
    const svgUrl = new URL(
      await provider.getPresignedUrl('org-1/xss.svg', { inline: true }),
    );
    const svgRes = await request(app.getHttpServer())
      .get(`${svgUrl.pathname}${svgUrl.search}`)
      .expect(200);
    expect(svgRes.headers['content-disposition']).toBe('attachment');
    expect(svgRes.headers['content-security-policy']).toBe(
      "sandbox; default-src 'none'",
    );

    // HTML requested inline must be forced to attachment
    await provider.uploadObject({
      key: 'org-1/xss.html',
      body: Buffer.from('<script>alert(1)</script>'),
      contentType: 'text/html',
    });
    const htmlUrl = new URL(
      await provider.getPresignedUrl('org-1/xss.html', { inline: true }),
    );
    const htmlRes = await request(app.getHttpServer())
      .get(`${htmlUrl.pathname}${htmlUrl.search}`)
      .expect(200);
    expect(htmlRes.headers['content-disposition']).toBe('attachment');
    expect(htmlRes.headers['content-security-policy']).toBe(
      "sandbox; default-src 'none'",
    );
  });

  it('serves extensionless files with signed contentType hint', async () => {
    const key = 'org-1/33kxguq1mx0r47u8';
    const csv = Buffer.from('col1,col2\na,b\n');
    await provider.uploadObject({ key, body: csv });

    const signedUrl = new URL(
      await provider.getPresignedUrl(key, {
        inline: false,
        filename: 'report.csv',
        contentType: 'text/csv',
      }),
    );
    const res = await request(app.getHttpServer())
      .get(`${signedUrl.pathname}${signedUrl.search}`)
      .expect(200);

    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(Buffer.from(res.text)).toEqual(csv);
  });

  it('handles lone surrogates in filename without throwing 500', async () => {
    const key = 'org-1/surrogate-test';
    await provider.uploadObject({
      key,
      body: Buffer.from('data'),
      contentType: 'application/pdf',
    });
    const signedUrl = new URL(
      await provider.getPresignedUrl(key, {
        inline: false,
        filename: 'bad\uD800file.pdf',
      }),
    );

    const res = await request(app.getHttpServer())
      .get(`${signedUrl.pathname}${signedUrl.search}`)
      .expect(200);
    expect(res.headers['content-disposition']).toContain('attachment');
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

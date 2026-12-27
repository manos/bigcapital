import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LocalStorageProvider } from './LocalStorageProvider';
import { encodeRFC5987ValueChars } from './StorageProvider.interface';

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

describe('LocalStorageProvider', () => {
  let tempDir: string;
  let provider: LocalStorageProvider;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bigcapital-local-store-'));
    provider = new LocalStorageProvider(
      new ConfigService({
        app: { baseUrl: 'https://books.example.com/' },
        jwt: { secret: 'test-jwt-secret-key' },
        storage: {
          provider: 'local',
          localPath: tempDir,
        },
      }),
    );
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('uploads, reads stream with stored contentType, and deletes an object', async () => {
    const key = 'org-1/550e8400-e29b-41d4-a716-446655440000';
    const payload = Buffer.from('hello pdf bytes');

    await provider.uploadObject({
      key,
      body: payload,
      contentType: 'application/pdf',
    });

    const obj = await provider.getObject(key);
    expect(obj.contentType).toBe('application/pdf');
    expect(obj.contentLength).toBe(payload.length);
    await expect(streamToBuffer(obj.stream)).resolves.toEqual(payload);

    await provider.deleteObject(key);
    await expect(provider.getObject(key)).rejects.toThrow(NotFoundException);
    // Deleting again is idempotent
    await expect(provider.deleteObject(key)).resolves.toBeUndefined();
  });

  it('uploads from a Readable stream and infers contentType from extension when metadata is absent', async () => {
    const key = 'org-2/items/5/photo.png';
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    await provider.uploadObject({
      key,
      body: Readable.from([pngHeader]),
    });

    const obj = await provider.getObject(key);
    expect(obj.contentType).toBe('image/png');
    await expect(streamToBuffer(obj.stream)).resolves.toEqual(pngHeader);
  });

  it('uses contentType hint for extensionless objects without magic bytes, while preferring magic bytes when present', async () => {
    // Plain CSV stored without .meta or extension (e.g. migrated from R2/S3)
    const csvKey = 'org-1/csv-no-ext';
    await provider.uploadObject({
      key: csvKey,
      body: Buffer.from('date,amount\n2026-01-01,100\n'),
    });
    const csvObj = await provider.getObject(csvKey, {
      contentType: 'text/csv',
    });
    expect(csvObj.contentType).toBe('text/csv');
    await streamToBuffer(csvObj.stream);

    // Binary PDF stored without .meta: magic bytes override spoofed hint
    const pdfKey = 'org-1/pdf-no-ext';
    await provider.uploadObject({
      key: pdfKey,
      body: Buffer.from('%PDF-1.7 test'),
    });
    const pdfObj = await provider.getObject(pdfKey, {
      contentType: 'text/plain',
    });
    expect(pdfObj.contentType).toBe('application/pdf');
    await streamToBuffer(pdfObj.stream);

    // Invalid contentType hint is ignored safely
    const badHintObj = await provider.getObject(csvKey, {
      contentType: 'text/csv\r\nX-Injected: bad',
    });
    expect(badHintObj.contentType).toBe('application/octet-stream');
    await streamToBuffer(badHintObj.stream);
  });

  it('rejects symlinks pointing outside baseDir', async () => {
    const outsideFile = path.join(os.tmpdir(), `outside-${Date.now()}.txt`);
    fs.writeFileSync(outsideFile, 'sensitive');
    try {
      const orgDir = path.join(tempDir, 'org-1');
      fs.mkdirSync(orgDir, { recursive: true });
      fs.symlinkSync(outsideFile, path.join(orgDir, 'escape-link'));

      await expect(provider.getObject('org-1/escape-link')).rejects.toThrow(
        ForbiddenException,
      );
    } finally {
      fs.rmSync(outsideFile, { force: true });
    }
  });

  it('deletes multiple objects best-effort without failing on missing keys', async () => {
    await provider.uploadObject({
      key: 'org-1/a.txt',
      body: Buffer.from('a'),
      contentType: 'text/plain',
    });

    await expect(
      provider.deleteObjects(['org-1/a.txt', 'org-1/missing.txt', '']),
    ).resolves.toBeUndefined();
    await expect(provider.getObject('org-1/a.txt')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects path traversal and unsafe keys on all operations', async () => {
    const badKeys = [
      '',
      '../etc/passwd',
      'org-1/../../etc/passwd',
      '/etc/passwd',
      'org-1\\..\\secret',
      'org-1/file\0.txt',
      '.meta/org-1/file',
      'org-1//file',
    ];

    for (const bad of badKeys) {
      await expect(
        provider.uploadObject({ key: bad, body: Buffer.from('x') }),
      ).rejects.toThrow(ForbiddenException);
      await expect(provider.getObject(bad)).rejects.toThrow(ForbiddenException);
      await expect(provider.deleteObject(bad)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(provider.getPresignedUrl(bad)).rejects.toThrow(
        ForbiddenException,
      );
    }
  });

  it('generates and verifies HMAC-signed URLs including contentType using BASE_URL and APP_JWT_SECRET', async () => {
    const key = 'org-1/invoice logo.png';
    const urlStr = await provider.getPresignedUrl(key, {
      expiresIn: 300,
      inline: false,
      filename: 'my logo.png',
      contentType: 'image/png',
    });

    const parsed = new URL(urlStr);
    expect(parsed.origin).toBe('https://books.example.com');
    expect(parsed.pathname).toBe('/api/storage/local/org-1/invoice%20logo.png');

    const expires = parsed.searchParams.get('expires')!;
    const sig = parsed.searchParams.get('sig')!;
    const disposition = parsed.searchParams.get('disposition')!;
    const filename = parsed.searchParams.get('filename')!;
    const contentType = parsed.searchParams.get('contentType')!;

    expect(disposition).toBe('attachment');
    expect(filename).toBe('my logo.png');
    expect(contentType).toBe('image/png');

    expect(
      provider.verifySignedUrl({
        key,
        expires,
        sig,
        disposition,
        filename,
        contentType,
      }),
    ).toEqual({
      key,
      disposition: 'attachment',
      filename: 'my logo.png',
      contentType: 'image/png',
    });

    // Tampering with contentType invalidates the signature
    expect(() =>
      provider.verifySignedUrl({
        key,
        expires,
        sig,
        disposition,
        filename,
        contentType: 'text/html',
      }),
    ).toThrow(ForbiddenException);
  });

  it('prefers STORAGE_SIGNING_SECRET over APP_JWT_SECRET when set', async () => {
    const customProvider = new LocalStorageProvider(
      new ConfigService({
        app: { baseUrl: 'https://books.example.com' },
        jwt: { secret: 'jwt-secret' },
        storage: {
          provider: 'local',
          localPath: tempDir,
          signingSecret: 'dedicated-signing-secret',
        },
      }),
    );

    const urlStr = await customProvider.getPresignedUrl('org-1/file');
    const parsed = new URL(urlStr);
    const expires = parsed.searchParams.get('expires')!;
    const sig = parsed.searchParams.get('sig')!;

    expect(
      customProvider.verifySignedUrl({ key: 'org-1/file', expires, sig }),
    ).toEqual({
      key: 'org-1/file',
      disposition: 'inline',
      filename: undefined,
      contentType: undefined,
    });

    // Signature from dedicated secret must not validate against JWT secret
    expect(() =>
      provider.verifySignedUrl({ key: 'org-1/file', expires, sig }),
    ).toThrow(ForbiddenException);
  });

  it('rejects expired, tampered, or missing signatures', async () => {
    const key = 'org-1/doc-1';
    const urlStr = await provider.getPresignedUrl(key, { expiresIn: 60 });
    const parsed = new URL(urlStr);
    const expires = parsed.searchParams.get('expires')!;
    const sig = parsed.searchParams.get('sig')!;

    // Tampered signature
    const badSig = (sig[0] === 'a' ? 'b' : 'a') + sig.slice(1);
    expect(() =>
      provider.verifySignedUrl({ key, expires, sig: badSig }),
    ).toThrow(ForbiddenException);

    // Tampered key
    expect(() =>
      provider.verifySignedUrl({ key: 'org-1/doc-2', expires, sig }),
    ).toThrow(ForbiddenException);

    // Tampered disposition
    expect(() =>
      provider.verifySignedUrl({
        key,
        expires,
        sig,
        disposition: 'attachment',
      }),
    ).toThrow(ForbiddenException);

    // Expired timestamp
    const pastExpires = String(Math.floor(Date.now() / 1000) - 10);
    expect(() =>
      provider.verifySignedUrl({ key, expires: pastExpires, sig }),
    ).toThrow(ForbiddenException);

    // Missing signature
    expect(() => provider.verifySignedUrl({ key, expires })).toThrow(
      ForbiddenException,
    );
  });

  it('maps failing keys to null in getPresignedUrls without failing the batch', async () => {
    const urls = await provider.getPresignedUrls([
      'org-1/ok.png',
      '../escape',
      '',
    ]);
    expect(urls['org-1/ok.png']).toContain('/api/storage/local/org-1/ok.png?');
    expect(urls['../escape']).toBeNull();
    expect(Object.keys(urls)).toEqual(['org-1/ok.png', '../escape']);
  });

  it('throws clear error in ensureBaseDir if path is not writable/directory', () => {
    const blockingFile = path.join(tempDir, 'not-a-dir');
    fs.writeFileSync(blockingFile, 'x');
    const badProvider = new LocalStorageProvider(
      new ConfigService({
        storage: { provider: 'local', localPath: blockingFile },
      }),
    );

    expect(() => badProvider.ensureBaseDir()).toThrow(
      /is not readable\/writable/,
    );
  });

  it('encodes RFC 5987 filenames safely including specials and lone surrogates', () => {
    expect(encodeRFC5987ValueChars("a'b(c)d*e!f.pdf")).toBe(
      'a%27b%28c%29d%2Ae%21f.pdf',
    );
    expect(() => encodeRFC5987ValueChars('bad\uD800name.pdf')).not.toThrow();
    expect(encodeRFC5987ValueChars('bad\uD800name.pdf')).toContain('%EF%BF%BD');
  });
});

import { createHmac, timingSafeEqual } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fromFile as fileTypeFromFile } from 'file-type';
import * as mime from 'mime-types';
import type * as multer from 'multer';
import {
  LocalMulterStorage,
  type LocalStorageEngineTarget,
} from './LocalMulterStorage';
import {
  normalizeMimeType,
  toWellFormedString,
  type StorageGetObjectOptions,
  type StorageMulterOptions,
  type StorageObject,
  type StoragePresignedUrlOptions,
  type StorageProvider,
  type StorageUploadObject,
} from './StorageProvider.interface';

export interface VerifySignedUrlParams {
  key: string;
  expires?: string;
  sig?: string;
  disposition?: string;
  filename?: string;
  contentType?: string;
}

export interface VerifiedSignedUrl {
  key: string;
  disposition: 'inline' | 'attachment';
  filename?: string;
  contentType?: string;
}

export class LocalStorageProvider
  implements StorageProvider, LocalStorageEngineTarget
{
  private readonly logger = new Logger(LocalStorageProvider.name);

  constructor(private readonly configService: ConfigService) {}

  public get baseDir(): string {
    return path.resolve(
      this.configService.get<string>('storage.localPath') ||
        '/data/attachments',
    );
  }

  public ensureBaseDir(): void {
    try {
      fs.mkdirSync(this.baseDir, { recursive: true });
      fs.accessSync(this.baseDir, fs.constants.R_OK | fs.constants.W_OK);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Local storage directory "${this.baseDir}" is not readable/writable: ${reason}. Check LOCAL_STORAGE_PATH and filesystem permissions.`,
      );
    }
  }

  public assertConfigured(): void {
    this.getSigningKey();
    if (!this.configService.get<string>('app.baseUrl')) {
      this.logger.warn(
        'BASE_URL is not configured; local storage URLs will fall back to http://localhost:3000.',
      );
    }
  }

  /**
   * Resolves a storage key to a filesystem path strictly inside `baseDir`,
   * rejecting empty keys, null bytes, backslashes, absolute paths, and traversal.
   */
  public resolveSafePath(key: string): string {
    if (
      !key ||
      typeof key !== 'string' ||
      key.includes('\0') ||
      key.includes('\\')
    ) {
      throw new ForbiddenException('Invalid storage key.');
    }
    if (path.isAbsolute(key)) {
      throw new ForbiddenException('Invalid storage key.');
    }
    const segments = key.split('/');
    if (
      segments.some(
        (seg) => seg === '' || seg === '.' || seg === '..' || seg === '.meta',
      )
    ) {
      throw new ForbiddenException('Invalid storage key.');
    }
    const base = this.baseDir;
    const resolved = path.resolve(base, key);
    if (!resolved.startsWith(base + path.sep)) {
      throw new ForbiddenException('Invalid storage key.');
    }
    return resolved;
  }

  private resolveMetaPath(key: string): string {
    this.resolveSafePath(key);
    const metaRoot = path.resolve(this.baseDir, '.meta');
    const metaPath = path.resolve(metaRoot, `${key}.json`);
    if (!metaPath.startsWith(metaRoot + path.sep)) {
      throw new ForbiddenException('Invalid storage key.');
    }
    return metaPath;
  }

  /** Ensures existing files and symlink targets resolve strictly inside `baseDir`. */
  private async assertRealPathContainment(filePath: string): Promise<string> {
    let realBase: string;
    try {
      realBase = await fs.promises.realpath(this.baseDir);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        throw new NotFoundException('Storage object not found.');
      }
      throw err;
    }

    let realFile: string;
    try {
      realFile = await fs.promises.realpath(filePath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        throw new NotFoundException('Storage object not found.');
      }
      throw err;
    }

    if (!realFile.startsWith(realBase + path.sep)) {
      throw new ForbiddenException('Invalid storage key.');
    }
    return realFile;
  }

  public async writeMetadata(key: string, contentType?: string): Promise<void> {
    const normalized = normalizeMimeType(contentType);
    if (!normalized) {
      return;
    }
    const metaPath = this.resolveMetaPath(key);
    await fs.promises.mkdir(path.dirname(metaPath), { recursive: true });
    await fs.promises.writeFile(
      metaPath,
      JSON.stringify({ contentType: normalized }),
      'utf8',
    );
  }

  private async readMetadataContentType(key: string): Promise<string | null> {
    try {
      const metaPath = this.resolveMetaPath(key);
      const raw = await fs.promises.readFile(metaPath, 'utf8');
      const parsed = JSON.parse(raw) as { contentType?: unknown };
      const normalized =
        typeof parsed.contentType === 'string'
          ? normalizeMimeType(parsed.contentType)
          : undefined;
      return normalized ?? null;
    } catch {
      return null;
    }
  }

  public async uploadObject(upload: StorageUploadObject): Promise<void> {
    const filePath = this.resolveSafePath(upload.key);
    await fs.promises.mkdir(path.dirname(filePath), { recursive: true });

    if (upload.body instanceof Readable) {
      await new Promise<void>((resolve, reject) => {
        const out = fs.createWriteStream(filePath);
        const onError = (err: Error) => {
          (upload.body as Readable).destroy();
          out.destroy();
          fs.unlink(filePath, () => reject(err));
        };
        (upload.body as Readable).on('error', onError);
        out.on('error', onError);
        out.on('finish', resolve);
        (upload.body as Readable).pipe(out);
      });
    } else {
      await fs.promises.writeFile(filePath, upload.body);
    }

    if (upload.contentType) {
      await this.writeMetadata(upload.key, upload.contentType);
    }
  }

  public async getObject(
    key: string,
    options: StorageGetObjectOptions = {},
  ): Promise<StorageObject> {
    const filePath = this.resolveSafePath(key);
    const realFile = await this.assertRealPathContainment(filePath);

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(realFile);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        throw new NotFoundException('Storage object not found.');
      }
      throw err;
    }

    if (!stat.isFile()) {
      throw new NotFoundException('Storage object not found.');
    }

    let contentType = await this.readMetadataContentType(key);
    if (!contentType) {
      const byExt = mime.lookup(filePath);
      if (typeof byExt === 'string') {
        contentType = normalizeMimeType(byExt) ?? null;
      }
    }
    if (!contentType) {
      const detected = await fileTypeFromFile(realFile).catch(() => undefined);
      contentType = normalizeMimeType(detected?.mime) ?? null;
    }
    if (!contentType && options.contentType) {
      contentType = normalizeMimeType(options.contentType) ?? null;
    }
    if (!contentType) {
      contentType = 'application/octet-stream';
    }

    return {
      stream: fs.createReadStream(realFile),
      contentType,
      contentLength: stat.size,
    };
  }

  public async deleteObject(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    const metaPath = this.resolveMetaPath(key);

    await Promise.all([
      fs.promises.unlink(filePath).catch((err) => {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      }),
      fs.promises.unlink(metaPath).catch((err) => {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      }),
    ]);
  }

  public async deleteObjects(keys: string[]): Promise<void> {
    const uniqueKeys = [...new Set(keys.filter(Boolean))];
    if (uniqueKeys.length === 0) {
      return;
    }
    const results = await Promise.allSettled(
      uniqueKeys.map((key) => this.deleteObject(key)),
    );
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        this.logger.warn(
          `Failed to delete local storage object: ${uniqueKeys[index]}`,
          result.reason instanceof Error ? result.reason.stack : undefined,
        );
      }
    });
  }

  private getSigningKey(): Buffer {
    const rawSecret =
      this.configService.get<string>('storage.signingSecret') ||
      this.configService.get<string>('jwt.secret');
    if (!rawSecret) {
      throw new Error(
        'Storage signing secret is not configured. Set STORAGE_SIGNING_SECRET or APP_JWT_SECRET.',
      );
    }
    return createHmac('sha256', rawSecret).update('storage-url').digest();
  }

  private signUrlPayload(
    key: string,
    expires: number,
    disposition: 'inline' | 'attachment',
    filename?: string,
    contentType?: string,
  ): string {
    const payload = JSON.stringify([
      key,
      expires,
      disposition,
      filename ?? '',
      contentType ?? '',
    ]);
    return createHmac('sha256', this.getSigningKey())
      .update(payload)
      .digest('hex');
  }

  public verifySignedUrl(params: VerifySignedUrlParams): VerifiedSignedUrl {
    this.resolveSafePath(params.key);

    const disposition = params.disposition ?? 'inline';
    if (disposition !== 'inline' && disposition !== 'attachment') {
      throw new ForbiddenException('Invalid disposition.');
    }

    let normalizedContentType: string | undefined;
    if (params.contentType !== undefined && params.contentType !== '') {
      normalizedContentType = normalizeMimeType(params.contentType);
      if (!normalizedContentType) {
        throw new ForbiddenException('Invalid contentType.');
      }
    }

    if (!params.expires || !/^\d+$/.test(params.expires)) {
      throw new ForbiddenException('Invalid URL expiration.');
    }
    const expires = Number(params.expires);
    if (!Number.isSafeInteger(expires)) {
      throw new ForbiddenException('Invalid URL expiration.');
    }
    if (expires < Math.floor(Date.now() / 1000)) {
      throw new ForbiddenException('Signed URL has expired.');
    }

    if (!params.sig || typeof params.sig !== 'string') {
      throw new ForbiddenException('Missing URL signature.');
    }

    const expected = this.signUrlPayload(
      params.key,
      expires,
      disposition,
      params.filename,
      normalizedContentType,
    );
    const sigBuf = Buffer.from(params.sig, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');

    if (
      sigBuf.length !== expectedBuf.length ||
      !timingSafeEqual(sigBuf, expectedBuf)
    ) {
      throw new ForbiddenException('Invalid URL signature.');
    }

    return {
      key: params.key,
      disposition,
      filename: params.filename,
      contentType: normalizedContentType,
    };
  }

  public async getPresignedUrl(
    key: string,
    options: StoragePresignedUrlOptions = {},
  ): Promise<string> {
    this.resolveSafePath(key);

    const expiresIn = options.expiresIn ?? 3600;
    const disposition: 'inline' | 'attachment' =
      options.inline === false ? 'attachment' : 'inline';
    const filename = options.filename
      ? toWellFormedString(options.filename)
      : undefined;
    const contentType = normalizeMimeType(options.contentType);
    const expires =
      Math.floor(Date.now() / 1000) + Math.max(1, Math.floor(expiresIn));
    const sig = this.signUrlPayload(
      key,
      expires,
      disposition,
      filename,
      contentType,
    );

    const baseUrl = (
      this.configService.get<string>('app.baseUrl') || 'http://localhost:3000'
    ).replace(/\/+$/, '');
    const encodedKey = key.split('/').map(encodeURIComponent).join('/');

    const searchParams = new URLSearchParams({
      expires: String(expires),
      sig,
    });
    if (disposition !== 'inline') {
      searchParams.set('disposition', disposition);
    }
    if (filename) {
      searchParams.set('filename', filename);
    }
    if (contentType) {
      searchParams.set('contentType', contentType);
    }

    return `${baseUrl}/api/storage/local/${encodedKey}?${searchParams.toString()}`;
  }

  public async getPresignedUrls(
    keys: string[],
    options: StoragePresignedUrlOptions = {},
  ): Promise<Record<string, string | null>> {
    const uniqueKeys = [...new Set(keys.filter(Boolean))];
    const results = await Promise.allSettled(
      uniqueKeys.map((key) => this.getPresignedUrl(key, options)),
    );
    return uniqueKeys.reduce<Record<string, string | null>>(
      (urls, key, index) => {
        const result = results[index];
        urls[key] = result.status === 'fulfilled' ? result.value : null;
        return urls;
      },
      {},
    );
  }

  public createMulterStorage(
    options: StorageMulterOptions,
  ): multer.StorageEngine {
    return new LocalMulterStorage(this, options);
  }
}

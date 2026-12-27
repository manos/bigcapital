import type { Readable } from 'node:stream';
import type * as multer from 'multer';
import type { Request } from 'express';

export interface StorageUploadObject {
  key: string;
  body: Buffer | Uint8Array | string | Readable;
  contentType?: string;
}

export interface StorageObject {
  stream: Readable;
  contentType: string;
  contentLength?: number;
}

export interface StoragePresignedUrlOptions {
  /** URL expiration in seconds. Defaults to 3600. */
  expiresIn?: number;
  /** Content-Disposition inline (true) vs attachment (false). Defaults to true. */
  inline?: boolean;
  /** Optional download filename included in Content-Disposition. */
  filename?: string;
}

export interface StorageMulterOptions {
  key: (
    req: Request,
    file: Express.Multer.File,
    cb: (error: Error | null, key?: string) => void,
  ) => void;
}

export interface StorageProvider {
  uploadObject(upload: StorageUploadObject): Promise<void>;
  getObject(key: string): Promise<StorageObject>;
  deleteObject(key: string): Promise<void>;
  deleteObjects(keys: string[]): Promise<void>;
  getPresignedUrl(
    key: string,
    options?: StoragePresignedUrlOptions,
  ): Promise<string>;
  getPresignedUrls(
    keys: string[],
    options?: StoragePresignedUrlOptions,
  ): Promise<Record<string, string | null>>;
  createMulterStorage(options: StorageMulterOptions): multer.StorageEngine;
}

/** Strips control chars and quotes so filenames are safe in HTTP Content-Disposition headers. */
export function sanitizeHeaderFilename(filename: string): string {
  return filename
    .replace(/[\r\n\x00-\x1f\x7f]/g, '')
    .replace(/["\\]/g, '_')
    .replace(/[^\x20-\x7e]/g, '_');
}

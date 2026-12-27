import type { Readable } from 'node:stream';
import type * as multer from 'multer';
import type { Request } from 'express';

export const VALID_MIME_TYPE_RE = /^[\w.+-]+\/[\w.+-]+$/;

export const SAFE_INLINE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
]);

export interface StorageUploadObject {
  key: string;
  body: Buffer | Uint8Array | string | Readable;
  contentType?: string;
}

export interface StorageGetObjectOptions {
  /** Optional MIME type hint (e.g., from database metadata for extensionless keys). */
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
  /** Optional MIME type hint (e.g., from database metadata for extensionless keys). */
  contentType?: string;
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
  getObject(
    key: string,
    options?: StorageGetObjectOptions,
  ): Promise<StorageObject>;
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

/** Validates and normalizes a MIME type string, returning undefined if invalid. */
export function normalizeMimeType(value?: string | null): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  if (value.includes('\r') || value.includes('\n')) return undefined;
  const base = value.split(';')[0].trim().toLowerCase();
  return VALID_MIME_TYPE_RE.test(base) ? base : undefined;
}

/** Strips control chars and quotes so filenames are safe in HTTP Content-Disposition headers. */
export function sanitizeHeaderFilename(filename: string): string {
  return filename
    .replace(/[\r\n\x00-\x1f\x7f]/g, '')
    .replace(/["\\]/g, '_')
    .replace(/[^\x20-\x7e]/g, '_');
}

/** Replaces lone UTF-16 surrogates with U+FFFD so URLSearchParams and encodeURIComponent never diverge or throw. */
export function toWellFormedString(str: string): string {
  const maybeWellFormed = str as unknown as {
    toWellFormed?: () => string;
  };
  return typeof maybeWellFormed.toWellFormed === 'function'
    ? maybeWellFormed.toWellFormed()
    : str.replace(
        /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g,
        (match) => (match.length === 1 ? '\uFFFD' : `${match[0]}\uFFFD`),
      );
}

/** Encodes a filename for RFC 5987 `filename*=UTF-8''...`, handling lone surrogates safely. */
export function encodeRFC5987ValueChars(filename: string): string {
  const cleaned = toWellFormedString(
    filename.replace(/[\r\n\x00-\x1f\x7f]/g, ''),
  );
  return encodeURIComponent(cleaned).replace(
    /['()*!]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

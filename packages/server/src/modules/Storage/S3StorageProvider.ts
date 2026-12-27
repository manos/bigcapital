import { Readable } from 'node:stream';
import { Logger } from '@nestjs/common';
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as multer from 'multer';
import * as multerS3 from 'multer-s3';
import {
  encodeRFC5987ValueChars,
  normalizeMimeType,
  sanitizeHeaderFilename,
  type StorageGetObjectOptions,
  type StorageMulterOptions,
  type StorageObject,
  type StoragePresignedUrlOptions,
  type StorageProvider,
  type StorageUploadObject,
} from './StorageProvider.interface';

export class S3StorageProvider implements StorageProvider {
  private readonly logger = new Logger(S3StorageProvider.name);

  constructor(
    private readonly s3Client: S3Client,
    private readonly bucket: string,
  ) {}

  public async uploadObject(upload: StorageUploadObject): Promise<void> {
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: upload.key,
        Body: upload.body,
        ContentType: upload.contentType,
      }),
    );
  }

  public async getObject(
    key: string,
    options: StorageGetObjectOptions = {},
  ): Promise<StorageObject> {
    const data = await this.s3Client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    let stream: Readable;
    if (data.Body instanceof Readable) {
      stream = data.Body;
    } else if (
      data.Body &&
      typeof (data.Body as { transformToByteArray?: () => Promise<Uint8Array> })
        .transformToByteArray === 'function'
    ) {
      const bytes = await (
        data.Body as { transformToByteArray: () => Promise<Uint8Array> }
      ).transformToByteArray();
      stream = Readable.from(Buffer.from(bytes));
    } else {
      stream = Readable.from([]);
    }

    const contentType =
      normalizeMimeType(data.ContentType) ||
      normalizeMimeType(options.contentType) ||
      'application/octet-stream';

    return {
      stream,
      contentType,
      contentLength: data.ContentLength,
    };
  }

  public async deleteObject(key: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  public async deleteObjects(keys: string[]): Promise<void> {
    const uniqueKeys = [...new Set(keys.filter(Boolean))];
    if (uniqueKeys.length === 0) {
      return;
    }
    try {
      await this.s3Client.send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: {
            Objects: uniqueKeys.map((key) => ({ Key: key })),
            Quiet: true,
          },
        }),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to delete S3 objects: ${uniqueKeys.join(', ')}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  public async getPresignedUrl(
    key: string,
    options: StoragePresignedUrlOptions = {},
  ): Promise<string> {
    const { expiresIn = 3600, inline = true, filename, contentType } = options;

    let ResponseContentDisposition = inline ? 'inline' : 'attachment';
    if (filename) {
      ResponseContentDisposition += `; filename="${sanitizeHeaderFilename(filename)}"; filename*=UTF-8''${encodeRFC5987ValueChars(filename)}`;
    }

    const normalizedType = normalizeMimeType(contentType);
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition,
      ...(normalizedType ? { ResponseContentType: normalizedType } : {}),
    });
    return getSignedUrl(this.s3Client, command, { expiresIn });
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
    return multerS3({
      s3: this.s3Client,
      bucket: this.bucket,
      contentType: multerS3.AUTO_CONTENT_TYPE,
      metadata: function (_req, file, cb) {
        cb(null, { fieldName: file.fieldname });
      },
      key: options.key as any,
      /** Omits multer-s3's default "private" ACL so ACL-disabled buckets accept uploads. */
      acl: function (_req, _file, cb) {
        cb(null, undefined);
      },
    });
  }
}

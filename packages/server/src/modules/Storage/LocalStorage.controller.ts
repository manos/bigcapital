import {
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { SkipSerialize } from '@/common/decorators/SkipSerialize.decorator';
import { PublicRoute } from '@/modules/Auth/guards/jwt.guard';
import { LocalStorageProvider } from './LocalStorageProvider';
import { STORAGE_PROVIDER } from './Storage.constants';
import {
  sanitizeHeaderFilename,
  type StorageProvider,
} from './StorageProvider.interface';

function singleQueryParam(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string') return value;
  throw new ForbiddenException('Invalid query parameter.');
}

@Controller('storage/local')
@PublicRoute()
@SkipSerialize()
export class LocalStorageController {
  constructor(
    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: StorageProvider,
  ) {}

  @Get('*')
  async serveFile(
    @Req() req: Request,
    @Res() res: Response,
    @Query('expires') expires?: unknown,
    @Query('sig') sig?: unknown,
    @Query('disposition') disposition?: unknown,
    @Query('filename') filename?: unknown,
  ): Promise<void> {
    if (!(this.storageProvider instanceof LocalStorageProvider)) {
      throw new NotFoundException();
    }

    const rawKey = (req.params as Record<string, string>)?.[0] ?? '';

    const verified = this.storageProvider.verifySignedUrl({
      key: rawKey,
      expires: singleQueryParam(expires),
      sig: singleQueryParam(sig),
      disposition: singleQueryParam(disposition),
      filename: singleQueryParam(filename),
    });

    const object = await this.storageProvider.getObject(verified.key);

    let contentDisposition: string = verified.disposition;
    if (verified.filename) {
      const safeName = sanitizeHeaderFilename(verified.filename);
      contentDisposition += `; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(verified.filename)}`;
    }

    res.set('Content-Type', object.contentType);
    res.set('Content-Disposition', contentDisposition);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Cache-Control', 'private, max-age=300');
    if (object.contentLength !== undefined) {
      res.set('Content-Length', String(object.contentLength));
    }

    object.stream.on('error', (err) => {
      if (!res.headersSent) {
        res.status(500).end();
      } else {
        res.destroy(err);
      }
    });
    res.on('close', () => {
      if (!object.stream.destroyed) {
        object.stream.destroy();
      }
    });
    object.stream.pipe(res);
  }
}

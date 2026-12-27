import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Request } from 'express';
import { fromFile as fileTypeFromFile } from 'file-type';
import type * as multer from 'multer';
import {
  normalizeMimeType,
  type StorageMulterOptions,
} from './StorageProvider.interface';

export interface LocalStorageEngineTarget {
  resolveSafePath(key: string): string;
  writeMetadata(key: string, contentType?: string): Promise<void>;
  deleteObject(key: string): Promise<void>;
}

export interface LocalUploadedFile extends Partial<Express.Multer.File> {
  key?: string;
}

export class LocalMulterStorage implements multer.StorageEngine {
  constructor(
    private readonly target: LocalStorageEngineTarget,
    private readonly options: StorageMulterOptions,
  ) {}

  public _handleFile(
    req: Request,
    file: Express.Multer.File,
    cb: (
      error?: any,
      info?: Partial<Express.Multer.File> & { key: string },
    ) => void,
  ): void {
    let settled = false;
    let filePath: string | undefined;
    let outStream: fs.WriteStream | undefined;

    const onAborted = () => fail(new Error('Upload request aborted.'));
    const onClose = () => {
      if (!settled && !req.complete) {
        fail(new Error('Upload connection closed before completion.'));
      }
    };
    const cleanupReqListeners = () => {
      if (typeof req?.off === 'function') {
        req.off('aborted', onAborted);
        req.off('close', onClose);
      } else if (typeof req?.removeListener === 'function') {
        req.removeListener('aborted', onAborted);
        req.removeListener('close', onClose);
      }
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanupReqListeners();
      file.stream.destroy();
      outStream?.destroy();
      if (filePath) {
        fs.unlink(filePath, () => cb(err));
      } else {
        cb(err);
      }
    };

    // Attach stream & request abort handlers synchronously before any async work.
    file.stream.on('error', fail);
    if (typeof req?.on === 'function') {
      req.on('aborted', onAborted);
      req.on('close', onClose);
    }

    this.options.key(req, file, async (keyError, key) => {
      if (settled) return;
      if (keyError || !key) {
        return fail(keyError || new Error('Storage key is required.'));
      }

      try {
        filePath = this.target.resolveSafePath(key);
        await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
      } catch (err) {
        return fail(err instanceof Error ? err : new Error(String(err)));
      }

      if (settled || file.stream.destroyed) {
        return fail(new Error('Upload stream aborted.'));
      }

      outStream = fs.createWriteStream(filePath);
      outStream.on('error', fail);
      outStream.on('finish', async () => {
        if (settled) return;
        settled = true;
        cleanupReqListeners();

        try {
          // Sniff magic bytes from disk rather than trusting client-claimed file.mimetype.
          const detected = await fileTypeFromFile(filePath!).catch(
            () => undefined,
          );
          const sniffedMime = normalizeMimeType(detected?.mime);
          if (sniffedMime) {
            await this.target.writeMetadata(key, sniffedMime);
          }
        } catch (err) {
          fs.unlink(filePath!, () => cb(err));
          return;
        }

        cb(null, {
          key,
          path: filePath,
          size: outStream!.bytesWritten,
        });
      });

      file.stream.pipe(outStream);
    });
  }

  public _removeFile(
    _req: Request,
    file: LocalUploadedFile,
    cb: (error: Error | null) => void,
  ): void {
    if (file.key) {
      this.target
        .deleteObject(file.key)
        .then(() => cb(null))
        .catch((err) =>
          cb(err instanceof Error ? err : new Error(String(err))),
        );
      return;
    }
    if (file.path) {
      fs.unlink(file.path, (err) => {
        if (err && (err as NodeJS.ErrnoException).code !== 'ENOENT') {
          return cb(err);
        }
        cb(null);
      });
      return;
    }
    cb(null);
  }
}

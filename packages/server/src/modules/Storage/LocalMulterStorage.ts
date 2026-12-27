import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Request } from 'express';
import type * as multer from 'multer';
import type { StorageMulterOptions } from './StorageProvider.interface';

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

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      file.stream.destroy();
      outStream?.destroy();
      if (filePath) {
        fs.unlink(filePath, () => cb(err));
      } else {
        cb(err);
      }
    };

    // Attach error handler synchronously before any async key/mkdir work.
    file.stream.on('error', fail);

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
        try {
          await this.target.writeMetadata(key, file.mimetype);
          cb(null, {
            key,
            path: filePath,
            size: outStream!.bytesWritten,
          });
        } catch (err) {
          fs.unlink(filePath!, () => cb(err));
        }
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

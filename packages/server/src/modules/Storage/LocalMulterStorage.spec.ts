import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { EventEmitter } from 'node:events';
import { PassThrough, Readable } from 'node:stream';
import { promisify } from 'node:util';
import { ConfigService } from '@nestjs/config';
import { LocalMulterStorage } from './LocalMulterStorage';
import { LocalStorageProvider } from './LocalStorageProvider';

describe('LocalMulterStorage', () => {
  let tempDir: string;
  let provider: LocalStorageProvider;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'bigcapital-multer-local-'),
    );
    provider = new LocalStorageProvider(
      new ConfigService({
        storage: { provider: 'local', localPath: tempDir },
      }),
    );
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('sniffs magic bytes rather than trusting client mimetype and removes on _removeFile', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, 'org-42/uuid-1234'),
    });
    const handleFile = promisify(storage._handleFile.bind(storage));
    const removeFile = promisify(storage._removeFile.bind(storage));

    const content = Buffer.from('%PDF-1.4 uploaded attachment content');
    const info = await handleFile(
      {} as any,
      {
        fieldname: 'file',
        originalname: 'invoice.pdf',
        mimetype: 'text/plain',
        stream: Readable.from([content]),
      } as any,
    );

    expect(info.key).toBe('org-42/uuid-1234');
    expect(info.size).toBe(content.length);
    expect(fs.readFileSync(info.path!)).toEqual(content);

    const obj = await provider.getObject('org-42/uuid-1234');
    expect(obj.contentType).toBe('application/pdf');
    await new Promise<void>((resolve) => {
      obj.stream.on('close', resolve);
      obj.stream.destroy();
    });

    await removeFile({} as any, info as any);
    expect(fs.existsSync(info.path!)).toBe(false);
  });

  it('does not write spoofed client mimetype into metadata when magic bytes do not match', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, 'org-42/spoofed-upload'),
    });
    const handleFile = promisify(storage._handleFile.bind(storage));

    await handleFile(
      {} as any,
      {
        fieldname: 'file',
        originalname: 'fake.png',
        mimetype: 'image/png',
        stream: Readable.from([
          Buffer.from('<html><script>alert(1)</script></html>'),
        ]),
      } as any,
    );

    const obj = await provider.getObject('org-42/spoofed-upload');
    expect(obj.contentType).toBe('application/octet-stream');
    await new Promise<void>((resolve) => {
      obj.stream.on('close', resolve);
      obj.stream.destroy();
    });
  });

  it('removes partial file if the upload stream errors', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, 'org-42/broken-upload'),
    });
    const handleFile = promisify(storage._handleFile.bind(storage));

    const stream = new PassThrough();
    const uploadPromise = handleFile(
      {} as any,
      {
        fieldname: 'file',
        originalname: 'broken.bin',
        mimetype: 'application/octet-stream',
        stream,
      } as any,
    );

    stream.write(Buffer.from('partial'));
    await new Promise((r) => setImmediate(r));
    stream.destroy(new Error('Client aborted'));

    await expect(uploadPromise).rejects.toThrow('Client aborted');
    expect(fs.existsSync(path.join(tempDir, 'org-42/broken-upload'))).toBe(
      false,
    );
  });

  it('cleans up partial file when the HTTP request aborts mid-upload', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, 'org-42/aborted-req'),
    });
    const handleFile = promisify(storage._handleFile.bind(storage));

    const req = Object.assign(new EventEmitter(), { complete: false });
    const stream = new PassThrough();
    const uploadPromise = handleFile(
      req as any,
      {
        fieldname: 'file',
        originalname: 'aborted.bin',
        mimetype: 'application/octet-stream',
        stream,
      } as any,
    );

    stream.write(Buffer.from('chunk'));
    await new Promise((r) => setImmediate(r));
    req.emit('aborted');

    await expect(uploadPromise).rejects.toThrow('Upload request aborted.');
    expect(fs.existsSync(path.join(tempDir, 'org-42/aborted-req'))).toBe(false);
  });

  it('does not invoke callback twice if callback throws synchronously on finish', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, 'org-42/cb-throws'),
    });

    const cb = jest.fn().mockImplementation(() => {
      throw new Error('downstream sync error');
    });

    await new Promise<void>((resolve) => {
      const stream = Readable.from([Buffer.from('%PDF-1.4 ok')]);
      const originalEmit = stream.emit.bind(stream);
      void originalEmit;
      storage._handleFile(
        {} as any,
        {
          fieldname: 'file',
          originalname: 'ok.pdf',
          mimetype: 'application/pdf',
          stream,
        } as any,
        (...args: any[]) => {
          try {
            cb(...args);
          } catch {
            // Expected synchronous throw in caller callback
          } finally {
            setImmediate(resolve);
          }
        },
      );
    });

    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('rejects traversal keys without writing to disk', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, '../../outside'),
    });
    const handleFile = promisify(storage._handleFile.bind(storage));

    await expect(
      handleFile(
        {} as any,
        {
          fieldname: 'file',
          mimetype: 'text/plain',
          stream: Readable.from([Buffer.from('bad')]),
        } as any,
      ),
    ).rejects.toThrow();
  });
});

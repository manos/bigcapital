import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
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

  it('writes uploaded file stream to disk with generated key and removes on _removeFile', async () => {
    const storage = new LocalMulterStorage(provider, {
      key: (_req, _file, cb) => cb(null, 'org-42/uuid-1234'),
    });
    const handleFile = promisify(storage._handleFile.bind(storage));
    const removeFile = promisify(storage._removeFile.bind(storage));

    const content = Buffer.from('uploaded attachment content');
    const info = await handleFile(
      {} as any,
      {
        fieldname: 'file',
        originalname: 'invoice.pdf',
        mimetype: 'application/pdf',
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

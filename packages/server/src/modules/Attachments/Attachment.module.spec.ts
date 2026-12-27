import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { promisify } from 'node:util';
import { S3Client } from '@aws-sdk/client-s3';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { ConfigService } from '@nestjs/config';
import { MULTER_MODULE_OPTIONS } from '@/common/constants/files.constants';
import { LocalStorageProvider } from '../Storage/LocalStorageProvider';
import { S3StorageProvider } from '../Storage/S3StorageProvider';
import { AttachmentsModule } from './Attachment.module';

function getMulterOptionsFactory() {
  const providers = Reflect.getMetadata(
    MODULE_METADATA.PROVIDERS,
    AttachmentsModule,
  );
  return providers.find(
    (provider) => provider.provide === MULTER_MODULE_OPTIONS,
  );
}

describe('AttachmentsModule Multer storage', () => {
  it('uploads attachments to S3 without sending an object ACL', async () => {
    const handle = jest.fn().mockResolvedValue({
      response: { statusCode: 200, headers: {}, body: Readable.from([]) },
    });
    const s3 = new S3Client({
      region: 'us-east-1',
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
      requestHandler: { handle },
    });
    const storageProvider = new S3StorageProvider(s3, 'attachments');
    const multerOptions = getMulterOptionsFactory();
    const { storage } = multerOptions.useFactory(storageProvider, {
      get: jest.fn().mockReturnValue('organization'),
    });
    const upload = promisify(storage._handleFile.bind(storage));
    await upload(
      {},
      {
        fieldname: 'file',
        stream: Readable.from([Buffer.from('attachment')]),
      },
    );

    const [request] = handle.mock.calls[0];
    expect(request.method).toBe('PUT');
    expect(request.headers).not.toHaveProperty('x-amz-acl');
  });

  it('uploads attachments to local filesystem without any S3 client', async () => {
    const tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'bigcapital-attach-local-'),
    );
    try {
      const storageProvider = new LocalStorageProvider(
        new ConfigService({
          storage: { provider: 'local', localPath: tempDir },
        }),
      );
      const multerOptions = getMulterOptionsFactory();
      const { storage } = multerOptions.useFactory(storageProvider, {
        get: jest.fn().mockReturnValue('org-123'),
      });
      const upload = promisify(storage._handleFile.bind(storage));
      const info = await upload(
        {},
        {
          fieldname: 'file',
          originalname: 'receipt.pdf',
          mimetype: 'application/pdf',
          stream: Readable.from([Buffer.from('%PDF-1.4 test')]),
        },
      );

      expect(info.key).toMatch(/^org-123\/[0-9a-f-]{36}$/);
      expect(info.size).toBe(13);
      expect(fs.readFileSync(path.join(tempDir, info.key), 'utf8')).toBe(
        '%PDF-1.4 test',
      );
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

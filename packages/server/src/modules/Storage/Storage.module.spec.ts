import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { LocalStorageProvider } from './LocalStorageProvider';
import { S3StorageProvider } from './S3StorageProvider';
import { STORAGE_PROVIDER, StorageModule } from './Storage.module';

describe('StorageModule', () => {
  it('boots cleanly in local mode with zero S3 env vars and creates LOCAL_STORAGE_PATH', async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bigcapital-mod-'));
    const localPath = path.join(tempRoot, 'nested', 'attachments');

    try {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                app: { baseUrl: 'http://localhost:3000' },
                jwt: { secret: 'secret' },
                storage: { provider: 'local', localPath },
                s3: {},
              }),
            ],
          }),
          StorageModule,
        ],
      }).compile();

      await moduleRef.init();
      const provider = moduleRef.get(STORAGE_PROVIDER);
      expect(provider).toBeInstanceOf(LocalStorageProvider);
      expect(fs.existsSync(localPath)).toBe(true);
      await moduleRef.close();
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('fails fast on startup when local mode has no signing secret configured', async () => {
    const tempRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'bigcapital-mod-nosecret-'),
    );

    try {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                app: { baseUrl: 'http://localhost:3000' },
                jwt: {},
                storage: { provider: 'local', localPath: tempRoot },
              }),
            ],
          }),
          StorageModule,
        ],
      }).compile();

      await expect(moduleRef.init()).rejects.toThrow(
        /Storage signing secret is not configured/,
      );
      await moduleRef.close();
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('logs a warning when BASE_URL is unset in local mode', async () => {
    const tempRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), 'bigcapital-mod-nobase-'),
    );
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    try {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [
              () => ({
                app: {},
                jwt: { secret: 'secret' },
                storage: { provider: 'local', localPath: tempRoot },
              }),
            ],
          }),
          StorageModule,
        ],
      }).compile();

      await moduleRef.init();
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('BASE_URL is not configured'),
      );
      await moduleRef.close();
    } finally {
      warnSpy.mockRestore();
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('defaults to S3StorageProvider when STORAGE_PROVIDER is s3', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              storage: { provider: 's3' },
              s3: { region: 'us-east-1', bucket: 'test-bucket' },
            }),
          ],
        }),
        StorageModule,
      ],
    }).compile();

    await moduleRef.init();
    const provider = moduleRef.get(STORAGE_PROVIDER);
    expect(provider).toBeInstanceOf(S3StorageProvider);
    await moduleRef.close();
  });

  it('throws on unsupported STORAGE_PROVIDER values', async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [() => ({ storage: { provider: 'gcs' } })],
          }),
          StorageModule,
        ],
      }).compile(),
    ).rejects.toThrow(/Unsupported STORAGE_PROVIDER "gcs"/);
  });
});

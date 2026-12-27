import { Global, Inject, Module, type OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { LocalStorageController } from './LocalStorage.controller';
import { LocalStorageProvider } from './LocalStorageProvider';
import { S3StorageProvider } from './S3StorageProvider';
import { STORAGE_PROVIDER } from './Storage.constants';
import type { StorageProvider } from './StorageProvider.interface';

export { STORAGE_PROVIDER } from './Storage.constants';
export type {
  StorageGetObjectOptions,
  StorageMulterOptions,
  StorageObject,
  StoragePresignedUrlOptions,
  StorageProvider,
  StorageUploadObject,
} from './StorageProvider.interface';

@Global()
@Module({
  imports: [ConfigModule],
  controllers: [LocalStorageController],
  providers: [
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): StorageProvider => {
        const explicitProvider = configService
          .get<string>('storage.provider')
          ?.trim()
          .toLowerCase();
        const s3Config = configService.get('s3') ?? {};
        const provider =
          explicitProvider || (s3Config.bucket?.trim() ? 's3' : 'local');

        if (provider === 'local') {
          return new LocalStorageProvider(configService);
        }

        if (provider !== 's3') {
          throw new Error(
            `Unsupported STORAGE_PROVIDER "${provider}". Expected "s3" or "local".`,
          );
        }

        const { accessKeyId, secretAccessKey } = s3Config;
        const s3Client = new S3Client({
          region: s3Config.region,
          // Static keys when both are set; otherwise the SDK's default credential
          // chain (EKS Pod Identity, IRSA, ECS task role, instance profile).
          ...(accessKeyId && secretAccessKey
            ? { credentials: { accessKeyId, secretAccessKey } }
            : {}),
          endpoint: s3Config.endpoint,
          forcePathStyle: s3Config.forcePathStyle,
        });
        return new S3StorageProvider(s3Client, s3Config.bucket);
      },
    },
  ],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule implements OnModuleInit {
  constructor(
    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: StorageProvider,
  ) {}

  onModuleInit(): void {
    if (this.storageProvider instanceof LocalStorageProvider) {
      this.storageProvider.ensureBaseDir();
      this.storageProvider.assertConfigured();
    }
  }
}

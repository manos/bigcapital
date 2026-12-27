import { registerAs } from '@nestjs/config';

export type StorageProviderType = 's3' | 'local';

export default registerAs('storage', () => ({
  provider: (
    process.env.STORAGE_PROVIDER || 's3'
  ).toLowerCase() as StorageProviderType,
  localPath: process.env.LOCAL_STORAGE_PATH || '/data/attachments',
  signingSecret: process.env.STORAGE_SIGNING_SECRET,
}));

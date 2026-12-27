import { registerAs } from '@nestjs/config';

export type StorageProviderType = 's3' | 'local';

/**
 * Resolves the storage provider:
 * - Explicit STORAGE_PROVIDER always wins.
 * - When unset, falls back to 's3' if S3_BUCKET is configured (preserving
 *   existing S3/R2/Garage installs), and 'local' otherwise for zero-config
 *   self-hosted setups.
 */
export function resolveStorageProvider(
  env: NodeJS.ProcessEnv = process.env,
): StorageProviderType {
  const explicit = env.STORAGE_PROVIDER?.trim().toLowerCase();
  if (explicit) {
    return explicit as StorageProviderType;
  }
  return env.S3_BUCKET?.trim() ? 's3' : 'local';
}

export default registerAs('storage', () => ({
  provider: resolveStorageProvider(),
  localPath: process.env.LOCAL_STORAGE_PATH || '/data/attachments',
  signingSecret: process.env.STORAGE_SIGNING_SECRET,
}));

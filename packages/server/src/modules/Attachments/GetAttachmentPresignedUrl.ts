import { Inject, Injectable } from '@nestjs/common';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentModel } from './models/Document.model';
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from '../Storage/Storage.module';

@Injectable()
export class GetAttachmentPresignedUrl {
  constructor(
    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,

    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: StorageProvider,
  ) {}

  /**
   * Retrieves the presigned url of the given attachment key with the original filename.
   * @param {string} key -
   * @returns {Promise<string>}
   */
  async getPresignedUrl(key: string): Promise<string> {
    const foundDocument = await this.documentModel()
      .query()
      .findOne({ key })
      .throwIfNotFound();

    return this.storageProvider.getPresignedUrl(key, {
      expiresIn: 300,
      inline: false,
      filename: foundDocument?.originName || undefined,
      contentType: foundDocument?.mimeType || undefined,
    });
  }
}

import { EventEmitter2 } from '@nestjs/event-emitter';
import { Inject, Injectable } from '@nestjs/common';
import { Item } from './models/Item';
import { events } from '@/common/events/events';
import { TransformerInjectable } from '../Transformer/TransformerInjectable.service';
import { ItemTransformer } from './Item.transformer';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { ClsService } from 'nestjs-cls';
import {
  STORAGE_PROVIDER,
  type StorageProvider,
} from '../Storage/Storage.module';

@Injectable()
export class GetItemService {
  constructor(
    @Inject(Item.name)
    private readonly itemModel: TenantModelProxy<typeof Item>,
    private readonly eventEmitter2: EventEmitter2,
    private readonly transformerInjectable: TransformerInjectable,
    private readonly clsService: ClsService,

    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: StorageProvider,
  ) {}

  /**
   * Retrieve the item details of the given id with associated details.
   * @param {number} tenantId - The tenant id.
   * @param {number} itemId - The item id.
   */
  public async getItem(itemId: number): Promise<any> {
    const item = await this.itemModel()
      .query()
      .findById(itemId)
      .withGraphFetched('sellAccount')
      .withGraphFetched('inventoryAccount')
      .withGraphFetched('category')
      .withGraphFetched('costAccount')
      .withGraphFetched('itemWarehouses.warehouse')
      .withGraphFetched('sellTaxRate')
      .withGraphFetched('purchaseTaxRate')
      .withGraphFetched('images(inDisplayOrder)')
      .throwIfNotFound();

    const imageUrls = await this.storageProvider.getPresignedUrls([
      item.pictureUri,
      ...(item.images ?? []).flatMap((image) => [
        image.key,
        image.thumbnailKey,
      ]),
    ]);

    const transformed = await this.transformerInjectable.transform(
      item,
      new ItemTransformer(),
      { imageUrls },
    );
    const eventPayload = { itemId };

    // Triggers the `onItemViewed` event.
    await this.eventEmitter2.emitAsync(events.item.onViewed, eventPayload);

    return transformed;
  }
}

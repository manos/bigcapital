import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateSaleReceipt } from './CreateSaleReceipt.service';
import { transformSaleReceiptToDuplicateDTO } from './DuplicateSaleReceipt.utils';
import { SaleReceipt } from '../models/SaleReceipt';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SettingsStore } from '@/modules/Settings/SettingsStore';
import { SETTINGS_PROVIDER } from '@/modules/Settings/Settings.types';
import { resolveDuplicateNumberFromSettings } from '@/utils/duplicate-transaction';

const SALE_RECEIPTS_SETTINGS_GROUP = 'sales_receipts';

@Injectable()
export class DuplicateSaleReceipt {
  constructor(
    private readonly createSaleReceiptService: CreateSaleReceipt,

    @Inject(SETTINGS_PROVIDER)
    private readonly settingsStore: () => Promise<SettingsStore>,

    @Inject(SaleReceipt.name)
    private readonly saleReceiptModel: TenantModelProxy<typeof SaleReceipt>,
  ) {}

  public async duplicateSaleReceipt(
    saleReceiptId: number,
  ): Promise<SaleReceipt> {
    const saleReceipt = await this.saleReceiptModel()
      .query()
      .findById(saleReceiptId)
      .withGraphFetched('[entries]');

    if (!saleReceipt) {
      throw new NotFoundException('Sale receipt not found.');
    }

    const { transactionNumber: receiptNumber } =
      await resolveDuplicateNumberFromSettings(
        this.settingsStore,
        SALE_RECEIPTS_SETTINGS_GROUP,
        saleReceipt.receiptNumber,
        (candidate) => this.isReceiptNumberTaken(candidate),
      );

    const saleReceiptDTO = transformSaleReceiptToDuplicateDTO(saleReceipt, {
      receiptNumber,
    });

    return this.createSaleReceiptService.createSaleReceipt(saleReceiptDTO);
  }

  private async isReceiptNumberTaken(receiptNumber: string): Promise<boolean> {
    const existing = await this.saleReceiptModel()
      .query()
      .findOne('receipt_number', receiptNumber);

    return Boolean(existing);
  }
}

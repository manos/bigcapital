import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateSaleInvoice } from './CreateSaleInvoice.service';
import { transformSaleInvoiceToDuplicateDTO } from './DuplicateSaleInvoice.utils';
import { SaleInvoice } from '../models/SaleInvoice';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SettingsStore } from '@/modules/Settings/SettingsStore';
import { SETTINGS_PROVIDER } from '@/modules/Settings/Settings.types';
import { resolveDuplicateNumberFromSettings } from '@/utils/duplicate-transaction';

const SALE_INVOICES_SETTINGS_GROUP = 'sales_invoices';

@Injectable()
export class DuplicateSaleInvoice {
  constructor(
    private readonly createSaleInvoiceService: CreateSaleInvoice,

    @Inject(SETTINGS_PROVIDER)
    private readonly settingsStore: () => Promise<SettingsStore>,

    @Inject(SaleInvoice.name)
    private readonly saleInvoiceModel: TenantModelProxy<typeof SaleInvoice>,
  ) {}

  public async duplicateSaleInvoice(
    saleInvoiceId: number,
  ): Promise<SaleInvoice> {
    const saleInvoice = await this.saleInvoiceModel()
      .query()
      .findById(saleInvoiceId)
      .withGraphFetched('[entries, paymentMethods]');

    if (!saleInvoice) {
      throw new NotFoundException('Sale invoice not found.');
    }

    const { transactionNumber: invoiceNo } =
      await resolveDuplicateNumberFromSettings(
        this.settingsStore,
        SALE_INVOICES_SETTINGS_GROUP,
        saleInvoice.invoiceNo,
        (candidate) => this.isInvoiceNoTaken(candidate),
      );

    const saleInvoiceDTO = transformSaleInvoiceToDuplicateDTO(saleInvoice, {
      invoiceNo,
    });

    return this.createSaleInvoiceService.createSaleInvoice(saleInvoiceDTO);
  }

  private async isInvoiceNoTaken(invoiceNo: string): Promise<boolean> {
    const existing = await this.saleInvoiceModel()
      .query()
      .findOne('invoice_no', invoiceNo);

    return Boolean(existing);
  }
}

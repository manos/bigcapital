import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { events } from '@/common/events/events';
import { ISaleInvoiceCreatedPayload } from '@/modules/SaleInvoices/SaleInvoice.types';
import { ConvertSaleEstimate } from '../commands/ConvetSaleEstimate.service';

@Injectable()
export class SaleEstimateConvertedSubscriber {
  constructor(private readonly convertSaleEstimate: ConvertSaleEstimate) {}

  /**
   * Marks the source sale estimate as converted when an invoice is created from it.
   * @param {ISaleInvoiceCreatedPayload} payload
   */
  @OnEvent(events.saleInvoice.onCreated)
  async handleConvertEstimateOnInvoiceCreated({
    saleInvoice,
    saleInvoiceDTO,
    trx,
  }: ISaleInvoiceCreatedPayload) {
    if (!saleInvoiceDTO?.fromEstimateId) {
      return;
    }
    await this.convertSaleEstimate.convertEstimateToInvoice(
      saleInvoiceDTO.fromEstimateId,
      saleInvoice.id,
      trx,
    );
  }
}

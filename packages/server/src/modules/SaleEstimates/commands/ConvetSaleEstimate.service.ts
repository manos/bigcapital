import * as moment from 'moment';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Knex } from 'knex';
import { SaleEstimate } from '../models/SaleEstimate';
import { events } from '@/common/events/events';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';

@Injectable()
export class ConvertSaleEstimate {
  constructor(
    private readonly eventPublisher: EventEmitter2,

    @Inject(SaleEstimate.name)
    private readonly saleEstimateModel: TenantModelProxy<typeof SaleEstimate>,
  ) {}

  /**
   * Converts estimate to invoice.
   * @param {number} estimateId -
   * @return {Promise<void>}
   */
  public async convertEstimateToInvoice(
    estimateId: number,
    invoiceId: number,
    trx?: Knex.Transaction,
  ): Promise<void> {
    // Retrieve details of the given sale estimate.
    const existingEstimate = await this.saleEstimateModel()
      .query(trx)
      .findById(estimateId)
      .throwIfNotFound();

    const convertedToInvoiceAt = moment().toMySqlDateTime();

    // Marks the estimate as converted from the given invoice.
    await this.saleEstimateModel().query(trx).where('id', estimateId).patch({
      convertedToInvoiceId: invoiceId,
      convertedToInvoiceAt,
    });

    const saleEstimate = Object.assign(existingEstimate, {
      convertedToInvoiceId: invoiceId,
      convertedToInvoiceAt,
    });

    // Triggers `onSaleEstimateConvertedToInvoice` event.
    await this.eventPublisher.emitAsync(
      events.saleEstimate.onConvertedToInvoice,
      {
        saleEstimate,
        saleEstimateId: estimateId,
        trx,
      },
    );
  }
}

import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { events } from '@/common/events/events';
import {
  ISaleEstimateCreatedPayload,
  ISaleEstimateDeletedPayload,
  ISaleEstimateEditedPayload,
} from '@/modules/SaleEstimates/types/SaleEstimates.types';
import { WriteTaxTransactionsItemEntries } from '../WriteTaxTransactionsItemEntries';

@Injectable()
export class WriteEstimateTaxTransactionsSubscriber {
  constructor(
    private readonly writeTaxTransactions: WriteTaxTransactionsItemEntries,
  ) {}

  /**
   * Writes the estimate tax transactions on estimate created.
   * @param {ISaleEstimateCreatedPayload} payload
   */
  @OnEvent(events.saleEstimate.onCreated)
  async writeEstimateTaxTransactionsOnCreated({
    saleEstimate,
    trx,
  }: ISaleEstimateCreatedPayload) {
    await this.writeTaxTransactions.writeTaxTransactionsFromItemEntries(
      saleEstimate.entries,
      trx,
    );
  }

  /**
   * Rewrites the estimate tax transactions on estimate edited.
   * @param {ISaleEstimateEditedPayload} payload
   */
  @OnEvent(events.saleEstimate.onEdited)
  async rewriteEstimateTaxTransactionsOnEdited({
    saleEstimate,
    trx,
  }: ISaleEstimateEditedPayload) {
    await this.writeTaxTransactions.rewriteTaxRateTransactionsFromItemEntries(
      saleEstimate.entries,
      'SaleEstimate',
      saleEstimate.id,
      trx,
    );
  }

  /**
   * Removes the estimate tax transactions on estimate deleted.
   * @param {ISaleEstimateDeletedPayload} payload
   */
  @OnEvent(events.saleEstimate.onDeleted)
  async removeEstimateTaxTransactionsOnDeleted({
    oldSaleEstimate,
    trx,
  }: ISaleEstimateDeletedPayload) {
    await this.writeTaxTransactions.removeTaxTransactionsFromItemEntries(
      oldSaleEstimate.id,
      'SaleEstimate',
      trx,
    );
  }
}

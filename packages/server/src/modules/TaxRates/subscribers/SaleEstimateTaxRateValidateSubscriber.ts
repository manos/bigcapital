import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { events } from '@/common/events/events';
import {
  ISaleEstimateCreatingPayload,
  ISaleEstimateEditingPayload,
} from '@/modules/SaleEstimates/types/SaleEstimates.types';
import { CommandTaxRatesValidators } from '../commands/CommandTaxRatesValidator.service';

@Injectable()
export class SaleEstimateTaxRateValidateSubscriber {
  constructor(
    private readonly taxRateDTOValidator: CommandTaxRatesValidators,
  ) {}

  /**
   * Validates estimate entries tax rate code existence when creating.
   * @param {ISaleEstimateCreatingPayload} payload
   */
  @OnEvent(events.saleEstimate.onCreating)
  async validateSaleEstimateEntriesTaxCodeExistenceOnCreating({
    estimateDTO,
  }: ISaleEstimateCreatingPayload) {
    await this.taxRateDTOValidator.validateItemEntriesTaxCode(
      estimateDTO.entries,
    );
  }

  /**
   * Validates estimate entries tax rate id existence when creating.
   * @param {ISaleEstimateCreatingPayload} payload
   */
  @OnEvent(events.saleEstimate.onCreating)
  async validateSaleEstimateEntriesTaxIdExistenceOnCreating({
    estimateDTO,
  }: ISaleEstimateCreatingPayload) {
    await this.taxRateDTOValidator.validateItemEntriesTaxCodeId(
      estimateDTO.entries,
    );
  }

  /**
   * Validates estimate entries tax rate code existence when editing.
   * @param {ISaleEstimateEditingPayload} payload
   */
  @OnEvent(events.saleEstimate.onEditing)
  async validateSaleEstimateEntriesTaxCodeExistenceOnEditing({
    estimateDTO,
  }: ISaleEstimateEditingPayload) {
    await this.taxRateDTOValidator.validateItemEntriesTaxCode(
      estimateDTO.entries,
    );
  }

  /**
   * Validates estimate entries tax rate id existence when editing.
   * @param {ISaleEstimateEditingPayload} payload
   */
  @OnEvent(events.saleEstimate.onEditing)
  async validateSaleEstimateEntriesTaxIdExistenceOnEditing({
    estimateDTO,
  }: ISaleEstimateEditingPayload) {
    await this.taxRateDTOValidator.validateItemEntriesTaxCodeId(
      estimateDTO.entries,
    );
  }
}

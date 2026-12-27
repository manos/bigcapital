import { sumBy } from 'lodash';
import { Transformer } from '@/modules/Transformer/Transformer';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import {
  getExlusiveTaxAmount,
  getInclusiveTaxAmount,
} from '@/modules/TaxRates/utils';

export class SaleEstimateTaxEntryTransformer extends Transformer {
  /**
   * Included attributes.
   * @returns {string[]}
   */
  public includeAttributes = (): string[] => {
    return [
      'id',
      'name',
      'taxRateCode',
      'taxRate',
      'taxRateId',
      'taxRateAmount',
      'taxRateAmountFormatted',
    ];
  };

  /**
   * Exclude attributes.
   * @returns {string[]}
   */
  public excludeAttributes = (): string[] => {
    return ['*'];
  };

  /**
   * Retrieves tax rate code.
   * @param taxEntry
   * @returns {string}
   */
  protected taxRateCode = (taxEntry) => {
    return taxEntry.taxRate?.code ?? '';
  };

  /**
   * Retrieves tax rate percentage.
   * @param taxEntry
   * @returns {number}
   */
  protected taxRate = (taxEntry) => {
    return Number(taxEntry.taxRate?.rate ?? taxEntry.rate ?? 0);
  };

  /**
   * Retrieves tax rate name.
   * @param taxEntry
   * @returns {string}
   */
  protected name = (taxEntry) => {
    return taxEntry.taxRate?.name ?? '';
  };

  /**
   * Retrieves tax rate amount summed across matching line entries (after line discounts).
   * Falls back to document subtotal when line entries are not provided.
   * @param taxEntry
   */
  protected taxRateAmount = (taxEntry) => {
    const entries = this.options.entries as ItemEntry[] | undefined;

    if (Array.isArray(entries) && entries.length > 0) {
      const matchingEntries = entries.filter(
        (entry) => Number(entry.taxRateId) === Number(taxEntry.taxRateId),
      );

      if (matchingEntries.length > 0) {
        const rate = this.taxRate(taxEntry);
        return sumBy(matchingEntries, (entry) => {
          const entryModel =
            entry instanceof ItemEntry
              ? entry
              : ItemEntry.fromJson({
                  ...entry,
                  isInclusiveTax: Boolean(
                    entry.isInclusiveTax ?? this.options.isInclusiveTax,
                  ),
                  taxRate: entry.taxRate ?? rate,
                });

          return entryModel.taxAmount;
        });
      }
    }

    const rate = this.taxRate(taxEntry);
    return this.options.isInclusiveTax
      ? getInclusiveTaxAmount(this.options.subtotal, rate)
      : getExlusiveTaxAmount(this.options.subtotal, rate);
  };

  /**
   * Retrieves formatted tax rate amount.
   * @returns {string}
   */
  protected taxRateAmountFormatted = (taxEntry) => {
    return this.formatNumber(this.taxRateAmount(taxEntry), {
      currencyCode: this.options.currencyCode,
    });
  };
}

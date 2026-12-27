import { groupBy } from 'lodash';
import { Transformer } from '@/modules/Transformer/Transformer';
import { SaleEstimate } from '../models/SaleEstimate';
import { ItemEntryTransformer } from '@/modules/TransactionItemEntry/ItemEntry.transformer';
import { AttachmentTransformer } from '@/modules/Attachments/Attachment.transformer';
import { SaleEstimateTaxEntryTransformer } from './SaleEstimateTaxEntry.transformer';

export class SaleEstimateTransfromer extends Transformer {
  /**
   * Include these attributes to sale estimate object.
   * @returns {Array}
   */
  public includeAttributes = (): string[] => {
    return [
      'formattedSubtotal',
      'subtotalLocalFormatted',
      'subtotalExludingTaxFormatted',
      'taxAmountWithheldFormatted',
      'taxAmountWithheldLocalFormatted',
      'formattedAmount',
      'formattedEstimateDate',
      'formattedExpirationDate',
      'formattedDeliveredAtDate',
      'formattedApprovedAtDate',
      'formattedRejectedAtDate',

      'discountAmountFormatted',
      'discountPercentageFormatted',
      'adjustmentFormatted',
      'totalFormatted',
      'totalLocalFormatted',

      'formattedCreatedAt',
      'taxes',
      'entries',
      'attachments',
    ];
  };

  /**
   * Retrieve formatted estimate date.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedEstimateDate = (estimate: SaleEstimate): string => {
    return this.formatDate(estimate.estimateDate);
  };

  /**
   * Retrieve formatted expiration date.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedExpirationDate = (estimate: SaleEstimate): string => {
    return this.formatDate(estimate.expirationDate);
  };

  /**
   * Retrieves the formatted estimate created at.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedCreatedAt = (estimate: SaleEstimate): string => {
    return this.formatDate(estimate.createdAt);
  };

  /**
   * Retrieve formatted delivered at date.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedDeliveredAtDate = (estimate: SaleEstimate): string => {
    return this.formatDate(estimate.deliveredAt);
  };

  /**
   * Retrieve formatted approved at date.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedApprovedAtDate = (estimate: SaleEstimate): string => {
    return this.formatDate(estimate.approvedAt);
  };

  /**
   * Retrieve formatted rejected at date.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedRejectedAtDate = (estimate: SaleEstimate): string => {
    return this.formatDate(estimate.rejectedAt);
  };

  /**
   * Retrieve formatted estimate amount.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedAmount = (estimate: SaleEstimate): string => {
    return this.formatMoney(estimate.amount, {
      currencyCode: estimate.currencyCode,
    });
  };

  /**
   * Retrieves the formatted estimate subtotal.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected formattedSubtotal = (estimate: SaleEstimate): string => {
    return this.formatNumber(estimate.amount, { money: false });
  };

  /**
   * Retrieves formatted subtotal in base currency.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected subtotalLocalFormatted = (estimate: SaleEstimate): string => {
    return this.formatNumber(estimate.subtotalLocal, {
      currencyCode:
        this.context?.organization?.baseCurrency ?? estimate.currencyCode,
    });
  };

  /**
   * Retrieves formatted subtotal excluding tax.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected subtotalExludingTaxFormatted = (estimate: SaleEstimate): string => {
    return this.formatNumber(estimate.subtotalExludingTax, {
      currencyCode: estimate.currencyCode,
    });
  };

  /**
   * Retrieves formatted tax amount withheld.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected taxAmountWithheldFormatted = (estimate: SaleEstimate): string => {
    return this.formatNumber(estimate.taxAmountWithheld ?? 0, {
      currencyCode: estimate.currencyCode,
    });
  };

  /**
   * Retrieves formatted tax amount withheld in base currency.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected taxAmountWithheldLocalFormatted = (
    estimate: SaleEstimate,
  ): string => {
    return this.formatNumber(estimate.taxAmountWithheldLocal, {
      currencyCode:
        this.context?.organization?.baseCurrency ?? estimate.currencyCode,
    });
  };

  /**
   * Retrieves formatted discount amount.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected discountAmountFormatted = (estimate: SaleEstimate): string => {
    return this.formatNumber(estimate.discountAmount, {
      currencyCode: estimate.currencyCode,
      excerptZero: true,
    });
  };

  /**
   * Retrieves formatted discount percentage.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected discountPercentageFormatted = (estimate: SaleEstimate): string => {
    return estimate.discountPercentage ? `${estimate.discountPercentage}%` : '';
  };

  /**
   * Retrieves formatted adjustment amount.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected adjustmentFormatted = (estimate: SaleEstimate): string => {
    return this.formatNumber(estimate.adjustment, {
      currencyCode: estimate.currencyCode,
      excerptZero: true,
    });
  };

  /**
   * Retrieves the formatted estimate total.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected totalFormatted = (estimate: SaleEstimate): string => {
    return this.formatMoney(estimate.total, {
      currencyCode: estimate.currencyCode,
    });
  };

  /**
   * Retrieves the formatted estimate total in local currency.
   * @param {SaleEstimate} estimate
   * @returns {string}
   */
  protected totalLocalFormatted = (estimate: SaleEstimate): string => {
    return this.formatMoney(estimate.totalLocal, {
      currencyCode:
        this.context?.organization?.baseCurrency ?? estimate.currencyCode,
    });
  };

  /**
   * Retrieves the taxes breakdown grouped by tax rate.
   * @param {SaleEstimate} estimate
   */
  protected taxes = (estimate: SaleEstimate) => {
    const taxTransactions =
      estimate.taxes && estimate.taxes.length > 0
        ? estimate.taxes
        : this.buildTaxEntriesFromItemEntries(estimate);

    return this.item(taxTransactions, new SaleEstimateTaxEntryTransformer(), {
      entries: estimate.entries,
      subtotal: estimate.subtotal,
      isInclusiveTax: estimate.isInclusiveTax,
      currencyCode: estimate.currencyCode,
    });
  };

  private buildTaxEntriesFromItemEntries(estimate: SaleEstimate) {
    const taxedEntries = (estimate.entries ?? []).filter((e) => e.taxRateId);
    if (taxedEntries.length === 0) {
      return [];
    }
    const grouped = groupBy(taxedEntries, 'taxRateId');

    return Object.entries(grouped).map(([taxRateId, group]) => {
      const firstEntry = group[0] as any;
      const rate = Number(firstEntry.taxRate ?? firstEntry.tax?.rate ?? 0);

      return {
        id: Number(taxRateId),
        taxRateId: Number(taxRateId),
        rate,
        taxRate: firstEntry.tax ?? {
          id: Number(taxRateId),
          name: '',
          code: '',
          rate,
        },
      };
    });
  }

  /**
   * Retrieves the entries of the sale estimate.
   * @param {SaleEstimate} estimate
   * @returns {}
   */
  protected entries = (estimate: SaleEstimate) => {
    return this.item(estimate.entries, new ItemEntryTransformer(), {
      currencyCode: estimate.currencyCode,
    });
  };

  /**
   * Retrieves the sale estimate attachments.
   * @param {SaleEstimate} estimate
   * @returns
   */
  protected attachments = (estimate: SaleEstimate) => {
    return this.item(estimate.attachments, new AttachmentTransformer());
  };
}

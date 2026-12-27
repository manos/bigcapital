import { contactAddressTextFormat } from '@/utils/address-text-format';
import { EstimatePdfBrandingAttributes } from './constants';

export const transformEstimateToPdfTemplate = (
  estimate,
): Partial<EstimatePdfBrandingAttributes> => {
  const entries = estimate.entries ?? [];
  const hasLineTax = entries.some(
    (entry) => entry.taxRate != null && Number(entry.taxRate) > 0,
  );

  return {
    expirationDate: estimate.formattedExpirationDate,
    estimateNumebr: estimate.estimateNumber,
    estimateDate: estimate.formattedEstimateDate,
    showLineTax: hasLineTax,
    lines: entries.map((entry) => ({
      item: entry.item?.name ?? '',
      description: entry.description,
      rate: entry.rateFormatted,
      quantity: entry.quantityFormatted,
      ...(hasLineTax
        ? {
            taxRate:
              entry.taxRate != null && Number(entry.taxRate) > 0
                ? entry.tax?.name
                  ? `${entry.tax.name} (${Number(entry.taxRate)}%)`
                  : `${Number(entry.taxRate)}%`
                : '-',
          }
        : {}),
      total: entry.totalFormatted,
    })),
    taxes: (estimate.taxes ?? []).map((tax) => ({
      label:
        tax.taxRate != null
          ? tax.name
            ? `${tax.name} (${Number(tax.taxRate)}%)`
            : `${Number(tax.taxRate)}%`
          : tax.name,
      amount: tax.taxRateAmountFormatted,
    })),
    total: estimate.totalFormatted,
    subtotal: estimate.formattedSubtotal,
    ...(estimate.isInclusiveTax
      ? { subtotalLabel: 'Subtotal (Tax Inclusive)' }
      : {}),
    discount: estimate.discountAmountFormatted,
    discountLabel: estimate.discountPercentageFormatted
      ? `Discount [${estimate.discountPercentageFormatted}]`
      : 'Discount',
    adjustment: estimate.adjustmentFormatted,
    customerNote: estimate.note,
    termsConditions: estimate.termsConditions,
    customerAddress: contactAddressTextFormat(estimate.customer),
  };
};

export const transformEstimateToMailDataArgs = (estimate: any) => {
  return {
    'Customer Name': estimate.customer.displayName,
    'Estimate Number': estimate.estimateNumber,
    'Estimate Date': estimate.formattedEstimateDate,
    'Estimate Amount': estimate.totalFormatted ?? estimate.formattedAmount,
    'Estimate Expiration Date': estimate.formattedExpirationDate,
  };
};

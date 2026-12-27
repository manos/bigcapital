import {
  computeDuplicateDates,
  pickDefined,
  transformItemEntriesForDuplicate,
} from '@/utils/duplicate-transaction';
import { CreateSaleEstimateDto } from '../dtos/SaleEstimate.dto';

const DUPLICATED_ESTIMATE_FIELDS = [
  'reference',
  'note',
  'termsConditions',
  'sendToEmail',
  'discount',
  'discountType',
  'adjustment',
  'exchangeRate',
  'branchId',
  'warehouseId',
  'pdfTemplateId',
] as const;

export const transformSaleEstimateToDuplicateDTO = (
  saleEstimate: Record<string, any>,
  overrides: { estimateNumber?: string },
): CreateSaleEstimateDto => {
  const { date: estimateDate, dueDate: expirationDate } = computeDuplicateDates(
    saleEstimate.estimateDate,
    saleEstimate.expirationDate,
  );
  const entries = transformItemEntriesForDuplicate(saleEstimate.entries);

  return {
    ...pickDefined(saleEstimate, DUPLICATED_ESTIMATE_FIELDS),
    customerId: saleEstimate.customerId,
    estimateDate,
    expirationDate,
    isInclusiveTax: Boolean(saleEstimate.isInclusiveTax),
    ...(overrides.estimateNumber
      ? { estimateNumber: overrides.estimateNumber }
      : {}),
    delivered: false,
    entries,
  } as CreateSaleEstimateDto;
};

import {
  computeDuplicateDates,
  pickDefined,
  transformItemEntriesForDuplicate,
} from '@/utils/duplicate-transaction';
import { CreateSaleReceiptDto } from '../dtos/SaleReceipt.dto';

const DUPLICATED_RECEIPT_FIELDS = [
  'referenceNo',
  'receiptMessage',
  'statement',
  'discount',
  'discountType',
  'adjustment',
  'exchangeRate',
  'branchId',
  'warehouseId',
  'pdfTemplateId',
] as const;

export const transformSaleReceiptToDuplicateDTO = (
  saleReceipt: Record<string, any>,
  overrides: { receiptNumber?: string },
): CreateSaleReceiptDto => {
  const { date: receiptDate } = computeDuplicateDates();
  const entries = transformItemEntriesForDuplicate(saleReceipt.entries);

  return {
    ...pickDefined(saleReceipt, DUPLICATED_RECEIPT_FIELDS),
    customerId: saleReceipt.customerId,
    depositAccountId: saleReceipt.depositAccountId,
    receiptDate,
    ...(overrides.receiptNumber
      ? { receiptNumber: overrides.receiptNumber }
      : {}),
    closed: false,
    entries,
  } as CreateSaleReceiptDto;
};

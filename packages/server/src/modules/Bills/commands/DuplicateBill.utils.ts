import {
  computeDuplicateDates,
  pickDefined,
  transformItemEntriesForDuplicate,
} from '@/utils/duplicate-transaction';
import { CreateBillDto } from '../dtos/Bill.dto';

const DUPLICATED_BILL_FIELDS = [
  'referenceNo',
  'note',
  'discount',
  'discountType',
  'adjustment',
  'exchangeRate',
  'branchId',
  'warehouseId',
  'projectId',
] as const;

export const transformBillToDuplicateDTO = (
  bill: Record<string, any>,
  overrides: { billNumber?: string },
): CreateBillDto => {
  const { date: billDate, dueDate } = computeDuplicateDates(
    bill.billDate,
    bill.dueDate,
  );
  const entries = transformItemEntriesForDuplicate(bill.entries, (entry) =>
    entry.landedCost === null || entry.landedCost === undefined
      ? {}
      : { landedCost: Boolean(entry.landedCost) },
  );

  return {
    ...pickDefined(bill, DUPLICATED_BILL_FIELDS),
    vendorId: bill.vendorId,
    billDate,
    dueDate,
    ...(overrides.billNumber ? { billNumber: overrides.billNumber } : {}),
    isInclusiveTax: Boolean(bill.isInclusiveTax),
    open: false,
    entries,
  } as CreateBillDto;
};

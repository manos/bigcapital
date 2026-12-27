import {
  computeDuplicateDates,
  pickDefined,
  transformItemEntriesForDuplicate,
} from '@/utils/duplicate-transaction';
import { CreateCreditNoteDto } from '../dtos/CreditNote.dto';

const DUPLICATED_CREDIT_NOTE_FIELDS = [
  'referenceNo',
  'note',
  'termsConditions',
  'discount',
  'discountType',
  'adjustment',
  'exchangeRate',
  'branchId',
  'warehouseId',
  'pdfTemplateId',
] as const;

export const transformCreditNoteToDuplicateDTO = (
  creditNote: Record<string, any>,
  overrides: { creditNoteNumber?: string },
): CreateCreditNoteDto => {
  const { date: creditNoteDate } = computeDuplicateDates();
  const entries = transformItemEntriesForDuplicate(creditNote.entries);

  return {
    ...pickDefined(creditNote, DUPLICATED_CREDIT_NOTE_FIELDS),
    customerId: creditNote.customerId,
    creditNoteDate,
    ...(overrides.creditNoteNumber
      ? { creditNoteNumber: overrides.creditNoteNumber }
      : {}),
    open: false,
    entries,
  } as CreateCreditNoteDto;
};

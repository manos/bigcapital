import {
  computeDuplicateDates,
  pickDefined,
} from '@/utils/duplicate-transaction';
import { CreateManualJournalDto } from '../dtos/ManualJournal.dto';

const DUPLICATED_MANUAL_JOURNAL_FIELDS = [
  'currencyCode',
  'exchangeRate',
  'journalType',
  'basis',
  'reference',
  'description',
  'branchId',
] as const;

const DUPLICATED_MANUAL_JOURNAL_ENTRY_FIELDS = [
  'credit',
  'debit',
  'accountId',
  'note',
  'contactId',
  'branchId',
  'projectId',
] as const;

export const transformManualJournalToDuplicateDTO = (
  manualJournal: Record<string, any>,
  overrides: { journalNumber?: string },
): CreateManualJournalDto => {
  const { date } = computeDuplicateDates();
  const entries = [...(manualJournal.entries ?? [])]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((entry, index) => {
      const trackingCategories = (entry.trackingCategories ?? []).map(
        (assignment: Record<string, any>) => ({
          categoryId: assignment.categoryId,
          optionId: assignment.optionId,
        }),
      );

      return {
        index: index + 1,
        ...pickDefined(entry, DUPLICATED_MANUAL_JOURNAL_ENTRY_FIELDS),
        ...(trackingCategories.length > 0 ? { trackingCategories } : {}),
      };
    });

  return {
    ...pickDefined(manualJournal, DUPLICATED_MANUAL_JOURNAL_FIELDS),
    date,
    ...(overrides.journalNumber
      ? { journalNumber: overrides.journalNumber }
      : {}),
    publish: false,
    entries,
  } as CreateManualJournalDto;
};

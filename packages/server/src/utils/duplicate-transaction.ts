import * as moment from 'moment';
import { transactionIncrement } from './transaction-increment';
import { SettingsStore } from '@/modules/Settings/SettingsStore';

/**
 * Default number of days between a duplicated transaction's date (today) and
 * its due / expiration date when the source has no valid offset.
 */
export const DUPLICATE_DEFAULT_DUE_DAYS = 7;

/**
 * Upper bound on candidate transaction numbers tried when looking for an unused
 * number, so a misconfigured sequence fails loudly instead of looping forever.
 */
export const DUPLICATE_MAX_NUMBER_TRIES = 1000;

/**
 * Item entry fields accepted by `ItemEntryDto`. The entry `id` and batch
 * allocations are never copied so the duplicate always gets fresh entries.
 */
export const DUPLICATED_ITEM_ENTRY_FIELDS = [
  'itemId',
  'quantity',
  'rate',
  'description',
  'discount',
  'discountType',
  'taxRateId',
  'warehouseId',
  'projectId',
  'sellAccountId',
  'costAccountId',
] as const;

/**
 * Picks keys from `source` whose values are neither `null` nor `undefined`.
 */
export const pickDefined = <T extends Record<string, any>>(
  source: T,
  keys: readonly string[],
): Partial<T> =>
  keys.reduce((acc, key) => {
    const value = source[key];
    return value === null || value === undefined
      ? acc
      : { ...acc, [key]: value };
  }, {} as Partial<T>);

/**
 * Computes today's date (start of day) and the duplicate's due/expiration date,
 * preserving the source transaction's non-negative day offset when valid or
 * falling back to `defaultOffsetDays` (7 days).
 */
export const computeDuplicateDates = (
  originalDate?: Date | string | null,
  originalDueDate?: Date | string | null,
  defaultOffsetDays: number = DUPLICATE_DEFAULT_DUE_DAYS,
): { date: Date; dueDate: Date } => {
  const today = moment().startOf('day');
  let offsetDays = defaultOffsetDays;

  if (originalDate && originalDueDate) {
    const start = moment(originalDate);
    const end = moment(originalDueDate);

    if (start.isValid() && end.isValid()) {
      const diff = end.startOf('day').diff(start.startOf('day'), 'days');
      if (diff >= 0) {
        offsetDays = diff;
      }
    }
  }

  return {
    date: today.toDate(),
    dueDate: today.clone().add(offsetDays, 'days').toDate(),
  };
};

/**
 * Transforms item entries from an existing transaction into fresh create-DTO
 * entries sorted by `index` and re-indexed sequentially starting at 1.
 */
export const transformItemEntriesForDuplicate = (
  entries: Array<Record<string, any>> | undefined,
  mapExtra?: (entry: Record<string, any>) => Record<string, any>,
): Array<Record<string, any>> =>
  [...(entries ?? [])]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((entry, index) => ({
      index: index + 1,
      ...pickDefined(entry, DUPLICATED_ITEM_ENTRY_FIELDS),
      ...(mapExtra ? mapExtra(entry) : {}),
    }));

export interface AutoIncrementNumberSettings {
  autoIncrement: boolean;
  prefix: string;
  nextNumber: string;
}

export interface ResolveDuplicateNumberOptions {
  /**
   * When auto-increment is disabled and `originalNumber` is blank, return an
   * empty result instead of fabricating `'1'` when the field is optional.
   * Defaults to `true`.
   */
  requireNumberWhenAutoDisabled?: boolean;
  maxTries?: number;
}

export interface ResolvedDuplicateNumber {
  /**
   * Explicit transaction number to pass into the Create DTO when
   * auto-increment is disabled (or `undefined` when auto-increment will assign
   * it, or when an optional number is left blank).
   */
  transactionNumber?: string;
  /**
   * Full resolved number (`${prefix}${nextNumber}` when auto-increment is on,
   * or the incremented candidate when off). Useful for Create flows that
   * always require the number field on the DTO even with auto-increment on.
   */
  resolvedNumber?: string;
  /**
   * Updated `next_number` to persist in settings when auto-increment had to
   * skip past collisions before Create runs.
   */
  nextNumber?: string;
}

/**
 * Resolves the next unused transaction number for a duplicated transaction.
 */
export const resolveDuplicateTransactionNumber = async (
  settings: AutoIncrementNumberSettings,
  originalNumber: string | null | undefined,
  isNumberTaken: (candidate: string) => Promise<boolean>,
  options?: ResolveDuplicateNumberOptions,
): Promise<ResolvedDuplicateNumber> => {
  const maxTries = options?.maxTries ?? DUPLICATE_MAX_NUMBER_TRIES;
  const requireNumberWhenAutoDisabled =
    options?.requireNumberWhenAutoDisabled ?? true;

  if (settings.autoIncrement) {
    const initialNextNumber = settings.nextNumber || '1';
    let nextNumber = initialNextNumber;

    for (let i = 0; i < maxTries; i++) {
      const candidate = `${settings.prefix}${nextNumber}`;
      if (!(await isNumberTaken(candidate))) {
        return {
          resolvedNumber: candidate,
          ...(nextNumber === settings.nextNumber ? {} : { nextNumber }),
        };
      }
      nextNumber = transactionIncrement(nextNumber);
    }
  } else {
    const trimmedOriginal = originalNumber?.trim() ?? '';
    if (!trimmedOriginal && !requireNumberWhenAutoDisabled) {
      return {};
    }

    let candidate = transactionIncrement(trimmedOriginal);
    for (let i = 0; i < maxTries; i++) {
      if (!(await isNumberTaken(candidate))) {
        return {
          transactionNumber: candidate,
          resolvedNumber: candidate,
        };
      }
      candidate = transactionIncrement(candidate);
    }
  }

  throw new Error(
    `Could not find an unused transaction number after ${maxTries} tries.`,
  );
};

/**
 * Resolves and persists (when auto-increment advances past collisions) the
 * next unused transaction number using the tenant's `SettingsStore`.
 */
export const resolveDuplicateNumberFromSettings = async (
  settingsProvider: () => Promise<SettingsStore>,
  group: string,
  originalNumber: string | null | undefined,
  isNumberTaken: (candidate: string) => Promise<boolean>,
  options?: ResolveDuplicateNumberOptions,
): Promise<ResolvedDuplicateNumber> => {
  const settings = await settingsProvider();

  const result = await resolveDuplicateTransactionNumber(
    {
      autoIncrement: Boolean(
        settings.get({ group, key: 'auto_increment' }, false),
      ),
      prefix: String(settings.get({ group, key: 'number_prefix' }, '')),
      nextNumber: String(settings.get({ group, key: 'next_number' }, '')),
    },
    originalNumber,
    isNumberTaken,
    options,
  );

  if (result.nextNumber !== undefined) {
    settings.set({ group, key: 'next_number' }, result.nextNumber);
    await settings.save();
  }

  return result;
};

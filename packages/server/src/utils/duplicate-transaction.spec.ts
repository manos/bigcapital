import * as moment from 'moment';
import {
  DUPLICATE_DEFAULT_DUE_DAYS,
  DUPLICATE_MAX_NUMBER_TRIES,
  computeDuplicateDates,
  pickDefined,
  resolveDuplicateNumberFromSettings,
  resolveDuplicateTransactionNumber,
  transformItemEntriesForDuplicate,
} from './duplicate-transaction';

const taken =
  (...numbers: string[]) =>
  async (candidate: string) =>
    numbers.includes(candidate);

describe('duplicate-transaction utils', () => {
  describe('pickDefined', () => {
    it('picks only non-null and non-undefined fields', () => {
      const result = pickDefined(
        { a: 1, b: null, c: undefined, d: '', e: 0, f: false },
        ['a', 'b', 'c', 'd', 'e', 'f'],
      );
      expect(result).toEqual({ a: 1, d: '', e: 0, f: false });
    });
  });

  describe('computeDuplicateDates', () => {
    it('preserves the original non-negative day offset', () => {
      const today = moment().startOf('day');
      const { date, dueDate } = computeDuplicateDates(
        '2024-01-01',
        '2024-01-31',
      );
      expect(moment(date).format('YYYY-MM-DD')).toBe(
        today.format('YYYY-MM-DD'),
      );
      expect(moment(dueDate).diff(moment(date), 'days')).toBe(30);
    });

    it('preserves a 0-day offset (due on receipt)', () => {
      const { date, dueDate } = computeDuplicateDates(
        '2024-05-10',
        '2024-05-10',
      );
      expect(moment(dueDate).diff(moment(date), 'days')).toBe(0);
    });

    it('falls back to 7 days when due date is missing or earlier than date', () => {
      const missing = computeDuplicateDates('2024-01-01', null);
      expect(moment(missing.dueDate).diff(moment(missing.date), 'days')).toBe(
        DUPLICATE_DEFAULT_DUE_DAYS,
      );

      const negative = computeDuplicateDates('2024-01-15', '2024-01-01');
      expect(moment(negative.dueDate).diff(moment(negative.date), 'days')).toBe(
        DUPLICATE_DEFAULT_DUE_DAYS,
      );
    });
  });

  describe('transformItemEntriesForDuplicate', () => {
    it('sorts by index, re-indexes sequentially, and strips id/batches', () => {
      const entries = transformItemEntriesForDuplicate(
        [
          {
            id: 20,
            index: 2,
            itemId: 9,
            quantity: 3,
            rate: 50,
            description: 'Line 2',
            batches: [{ batchId: 1, quantity: 3 }],
            batchId: 1,
          },
          {
            id: 10,
            index: 1,
            itemId: 4,
            quantity: 1,
            rate: 100,
            description: 'Line 1',
            taxRateId: 2,
            sellAccountId: 100,
            costAccountId: null,
          },
        ],
        (entry) => ({ landedCost: Boolean(entry.landedCost) }),
      );

      expect(entries).toEqual([
        {
          index: 1,
          itemId: 4,
          quantity: 1,
          rate: 100,
          description: 'Line 1',
          taxRateId: 2,
          sellAccountId: 100,
          landedCost: false,
        },
        {
          index: 2,
          itemId: 9,
          quantity: 3,
          rate: 50,
          description: 'Line 2',
          landedCost: false,
        },
      ]);
      expect(entries[0]).not.toHaveProperty('id');
      expect(entries[1]).not.toHaveProperty('batches');
      expect(entries[1]).not.toHaveProperty('batchId');
    });
  });

  describe('resolveDuplicateTransactionNumber', () => {
    it('returns resolvedNumber without updating nextNumber when sequence number is free', async () => {
      const result = await resolveDuplicateTransactionNumber(
        { autoIncrement: true, prefix: 'INV-', nextNumber: '00013' },
        'INV-00012',
        taken('INV-00012'),
      );
      expect(result).toEqual({ resolvedNumber: 'INV-00013' });
    });

    it('advances the auto-increment sequence past numbers already in use', async () => {
      const result = await resolveDuplicateTransactionNumber(
        { autoIncrement: true, prefix: 'INV-', nextNumber: '00013' },
        'INV-00012',
        taken('INV-00013', 'INV-00014'),
      );
      expect(result).toEqual({
        resolvedNumber: 'INV-00015',
        nextNumber: '00015',
      });
    });

    it('preserves zero padding when advancing past collisions', async () => {
      const result = await resolveDuplicateTransactionNumber(
        { autoIncrement: true, prefix: 'EST-', nextNumber: '00009' },
        'EST-00008',
        taken('EST-00009'),
      );
      expect(result).toEqual({
        resolvedNumber: 'EST-00010',
        nextNumber: '00010',
      });
    });

    it('increments the original number when auto-increment is disabled', async () => {
      const result = await resolveDuplicateTransactionNumber(
        { autoIncrement: false, prefix: 'INV-', nextNumber: '00013' },
        'INV-00012',
        taken('INV-00013'),
      );
      expect(result).toEqual({
        transactionNumber: 'INV-00014',
        resolvedNumber: 'INV-00014',
      });
    });

    it('leaves optional blank numbers undefined when requireNumberWhenAutoDisabled is false', async () => {
      const result = await resolveDuplicateTransactionNumber(
        { autoIncrement: false, prefix: '', nextNumber: '' },
        null,
        async () => false,
        { requireNumberWhenAutoDisabled: false },
      );
      expect(result).toEqual({});
    });

    it('throws after max tries when all candidates are taken', async () => {
      await expect(
        resolveDuplicateTransactionNumber(
          { autoIncrement: true, prefix: 'INV-', nextNumber: '1' },
          'INV-0',
          async () => true,
        ),
      ).rejects.toThrow(`after ${DUPLICATE_MAX_NUMBER_TRIES} tries`);
    });
  });

  describe('resolveDuplicateNumberFromSettings', () => {
    it('persists updated next_number to settings store on collision', async () => {
      const store = {
        get: jest.fn(({ key }: { key: string }, fallback?: any) => {
          if (key === 'auto_increment') return true;
          if (key === 'number_prefix') return 'CN-';
          if (key === 'next_number') return '00002';
          return fallback;
        }),
        set: jest.fn(),
        save: jest.fn().mockResolvedValue(undefined),
      };

      const result = await resolveDuplicateNumberFromSettings(
        async () => store as any,
        'credit_note',
        'CN-00001',
        taken('CN-00002'),
      );

      expect(result).toEqual({
        resolvedNumber: 'CN-00003',
        nextNumber: '00003',
      });
      expect(store.set).toHaveBeenCalledWith(
        { group: 'credit_note', key: 'next_number' },
        '00003',
      );
      expect(store.save).toHaveBeenCalledTimes(1);
    });
  });
});

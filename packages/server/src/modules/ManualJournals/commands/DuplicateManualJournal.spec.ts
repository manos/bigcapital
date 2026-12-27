import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateManualJournal } from './DuplicateManualJournal.service';
import { transformManualJournalToDuplicateDTO } from './DuplicateManualJournal.utils';

describe('DuplicateManualJournal', () => {
  const sourceJournal = {
    id: 71,
    journalNumber: 'MJ-00010',
    date: '2024-07-01',
    currencyCode: 'USD',
    exchangeRate: 1,
    journalType: 'General',
    basis: 'accrual',
    reference: 'ACC-7',
    description: 'Monthly accrual',
    branchId: 1,
    publishedAt: '2024-07-01 15:00:00',
    entries: [
      {
        id: 2,
        index: 2,
        accountId: 200,
        credit: 500,
        debit: 0,
        note: 'Accrued liability',
        contactId: 3,
        branchId: 1,
        projectId: 4,
        trackingCategories: [{ categoryId: 10, optionId: 20 }],
      },
      {
        id: 1,
        index: 1,
        accountId: 100,
        credit: 0,
        debit: 500,
        note: 'Expense side',
        trackingCategories: [],
      },
    ],
  };

  it('transforms a manual journal to a draft duplicate DTO with trackingCategories', () => {
    const dto = transformManualJournalToDuplicateDTO(sourceJournal, {
      journalNumber: 'MJ-00011',
    });

    const today = moment().startOf('day').format('YYYY-MM-DD');
    expect(moment(dto.date).format('YYYY-MM-DD')).toBe(today);
    expect(dto.publish).toBe(false);
    expect(dto.journalNumber).toBe('MJ-00011');
    expect(dto.currencyCode).toBe('USD');
    expect(dto.journalType).toBe('General');
    expect(dto.basis).toBe('accrual');
    expect(dto.reference).toBe('ACC-7');
    expect(dto.description).toBe('Monthly accrual');
    expect(dto.branchId).toBe(1);
    expect((dto as any).publishedAt).toBeUndefined();
    expect(dto.entries).toEqual([
      {
        index: 1,
        accountId: 100,
        credit: 0,
        debit: 500,
        note: 'Expense side',
      },
      {
        index: 2,
        accountId: 200,
        credit: 500,
        debit: 0,
        note: 'Accrued liability',
        contactId: 3,
        branchId: 1,
        projectId: 4,
        trackingCategories: [{ categoryId: 10, optionId: 20 }],
      },
    ]);
  });

  it('delegates creation with resolved journalNumber and throws NotFoundException when missing', async () => {
    const createManualJournalService = {
      makeJournalEntries: jest.fn(async (dto) => ({ id: 72, ...dto })),
    };
    const settings = {
      get: jest.fn(({ key }: { key: string }, fallback?: any) => {
        if (key === 'auto_increment') return true;
        if (key === 'number_prefix') return 'MJ-';
        if (key === 'next_number') return '00011';
        return fallback;
      }),
      set: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceJournal),
      findOne: jest.fn(async (_col: string, val: string) =>
        val === 'MJ-00011' ? { id: 70 } : null,
      ),
    };
    const service = new DuplicateManualJournal(
      createManualJournalService as any,
      async () => settings as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateManualJournal(71);
    expect(created.id).toBe(72);
    expect(settings.set).toHaveBeenCalledWith(
      { group: 'manual_journals', key: 'next_number' },
      '00012',
    );
    expect(createManualJournalService.makeJournalEntries).toHaveBeenCalledWith(
      expect.objectContaining({
        journalNumber: 'MJ-00012',
        publish: false,
      }),
    );

    queryBuilder.withGraphFetched.mockResolvedValueOnce(null);
    await expect(service.duplicateManualJournal(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});

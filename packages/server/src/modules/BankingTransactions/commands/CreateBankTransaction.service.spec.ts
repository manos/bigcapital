import { ACCOUNT_TYPE } from '@/constants/accounts';
import { ERRORS } from '../constants';
import { CommandBankTransactionValidator } from './CommandCasflowValidator.service';
import { CreateBankTransactionService } from './CreateBankTransaction.service';

describe('CreateBankTransactionService (split transactions)', () => {
  const buildService = (accountsById: Record<number, any>) => {
    const validator = new CommandBankTransactionValidator();
    const uow = {
      withTransaction: jest.fn(async (cb: (trx: any) => Promise<any>) =>
        cb({}),
      ),
    } as any;
    const eventPublisher = {
      emitAsync: jest.fn().mockResolvedValue([]),
    } as any;
    const autoIncrement = {
      getNextTransactionNumber: jest.fn().mockResolvedValue('TRX-100'),
    } as any;
    const branchDTOTransform = {
      transformDTO: async (dto: any) => dto,
    } as any;

    const upsertGraph = jest.fn(async (graph: any) => ({
      id: 99,
      isPublished: true,
      ...graph,
    }));
    const bankTransactionModel = jest.fn(() => ({
      query: jest.fn(() => ({
        upsertGraph,
      })),
    })) as any;

    const accountModel = jest.fn(() => ({
      query: jest.fn(() => ({
        findById: jest.fn((id: number) => ({
          throwIfNotFound: jest.fn(async () => {
            const account = accountsById[id];
            if (!account) {
              throw new Error(`Account ${id} not found`);
            }
            return account;
          }),
        })),
      })),
    })) as any;

    const service = new CreateBankTransactionService(
      validator,
      uow,
      eventPublisher,
      autoIncrement,
      branchDTOTransform,
      bankTransactionModel,
      accountModel,
    );

    return { service, upsertGraph, eventPublisher };
  };

  const accounts = {
    1: { id: 1, accountType: ACCOUNT_TYPE.BANK, currencyCode: 'USD' },
    10: { id: 10, accountType: ACCOUNT_TYPE.INCOME, currencyCode: 'USD' },
    11: { id: 11, accountType: ACCOUNT_TYPE.OTHER_INCOME, currencyCode: 'USD' },
    20: { id: 20, accountType: ACCOUNT_TYPE.EXPENSE, currencyCode: 'USD' },
    21: {
      id: 21,
      accountType: ACCOUNT_TYPE.OTHER_EXPENSE,
      currencyCode: 'USD',
    },
  };

  it('persists split lines and sets header creditAccountId to the first entry', async () => {
    const { service, upsertGraph } = buildService(accounts);

    await service.newCashflowTransaction({
      date: new Date('2026-01-20') as any,
      transactionType: 'OtherIncome',
      description: 'Split deposit',
      amount: 0.3,
      exchangeRate: 1,
      currencyCode: 'USD',
      cashflowAccountId: 1,
      creditAccountId: 0,
      publish: true,
      entries: [
        { creditAccountId: 10, amount: 0.1, description: 'Line A' },
        { creditAccountId: 11, amount: 0.2, description: 'Line B' },
      ],
    });

    expect(upsertGraph).toHaveBeenCalledTimes(1);
    const saved = upsertGraph.mock.calls[0][0];
    expect(saved.creditAccountId).toBe(10);
    expect(saved.entries).toEqual([
      {
        cashflowAccountId: 1,
        creditAccountId: 10,
        amount: 0.1,
        description: 'Line A',
        index: 1,
      },
      {
        cashflowAccountId: 1,
        creditAccountId: 11,
        amount: 0.2,
        description: 'Line B',
        index: 2,
      },
    ]);
  });

  it('rejects split entries when sum differs from transaction amount by >= 1 cent', async () => {
    const { service, upsertGraph } = buildService(accounts);

    await expect(
      service.newCashflowTransaction({
        date: new Date('2026-01-20') as any,
        transactionType: 'OtherExpense',
        description: 'Mismatch',
        amount: 100,
        exchangeRate: 1,
        currencyCode: 'USD',
        cashflowAccountId: 1,
        creditAccountId: 20,
        publish: true,
        entries: [
          { creditAccountId: 20, amount: 49.99 },
          { creditAccountId: 21, amount: 50.0 },
        ],
      }),
    ).rejects.toMatchObject({ errorType: ERRORS.SPLIT_ENTRIES_SUM_MISMATCH });

    expect(upsertGraph).not.toHaveBeenCalled();
  });

  it('rejects split entries with fewer than 2 lines', async () => {
    const { service, upsertGraph } = buildService(accounts);

    await expect(
      service.newCashflowTransaction({
        date: new Date('2026-01-20') as any,
        transactionType: 'OtherIncome',
        description: 'Single line split',
        amount: 100,
        exchangeRate: 1,
        currencyCode: 'USD',
        cashflowAccountId: 1,
        creditAccountId: 10,
        publish: true,
        entries: [{ creditAccountId: 10, amount: 100 }],
      }),
    ).rejects.toMatchObject({ errorType: ERRORS.SPLIT_ENTRIES_MIN_TWO });

    await expect(
      service.newCashflowTransaction({
        date: new Date('2026-01-20') as any,
        transactionType: 'OtherIncome',
        description: 'Empty split',
        amount: 100,
        exchangeRate: 1,
        currencyCode: 'USD',
        cashflowAccountId: 1,
        creditAccountId: 10,
        publish: true,
        entries: [],
      }),
    ).rejects.toMatchObject({ errorType: ERRORS.SPLIT_ENTRIES_MIN_TWO });

    expect(upsertGraph).not.toHaveBeenCalled();
  });

  it('rejects split entries with non-positive line amounts', async () => {
    const { service } = buildService(accounts);

    await expect(
      service.newCashflowTransaction({
        date: new Date('2026-01-20') as any,
        transactionType: 'OtherExpense',
        description: 'Zero line',
        amount: 100,
        exchangeRate: 1,
        currencyCode: 'USD',
        cashflowAccountId: 1,
        creditAccountId: 20,
        publish: true,
        entries: [
          { creditAccountId: 20, amount: 100 },
          { creditAccountId: 21, amount: 0 },
        ],
      }),
    ).rejects.toMatchObject({ errorType: ERRORS.SPLIT_ENTRY_AMOUNT_INVALID });
  });

  it('validates each split entry account against the transaction type rules', async () => {
    const { service } = buildService(accounts);

    await expect(
      service.newCashflowTransaction({
        date: new Date('2026-01-20') as any,
        transactionType: 'OtherIncome',
        description: 'Invalid entry account',
        amount: 100,
        exchangeRate: 1,
        currencyCode: 'USD',
        cashflowAccountId: 1,
        creditAccountId: 10,
        publish: true,
        entries: [
          { creditAccountId: 10, amount: 50 },
          { creditAccountId: 20, amount: 50 }, // expense account is invalid for OtherIncome
        ],
      }),
    ).rejects.toMatchObject({
      errorType: ERRORS.CREDIT_ACCOUNTS_HAS_INVALID_TYPE,
    });
  });
});

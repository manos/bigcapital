import { GetBankAccountTransactions } from './GetBankAccountTransactions';
import { GetBankAccountTransactionsRepository } from './GetBankAccountTransactionsRepo.service';
import { getBankAccountTransactionsDefaultQuery } from './_utils';

const buildRepo = (overrides: Record<string, any> = {}) =>
  ({
    accountNormal: 'debit',
    openingBalance: 0,
    transactions: [],
    uncategorizedTransactionsMapByRef: new Map(),
    matchedBankTransactionsMapByRef: new Map(),
    ...overrides,
  }) as any;

const i18nMock = {
  t: (key: string) => key,
} as any;

describe('GetBankAccountTransactions', () => {
  it('computes descending running balance for debit-normal accounts (Bank/Cash)', () => {
    const repo = buildRepo({
      accountNormal: 'debit',
      // Newest: withdrawal 30, Older: deposit 100 => net +70
      openingBalance: 70,
      transactions: [
        {
          date: '2026-01-10',
          credit: 30,
          debit: 0,
          referenceId: 2,
          referenceType: 'OtherExpense',
          referenceTypeFormatted: 'OtherExpense',
          transactionNumber: 'TRX-2',
          referenceNumber: null,
          reconciledLineId: null,
        },
        {
          date: '2026-01-05',
          credit: 0,
          debit: 100,
          referenceId: 1,
          referenceType: 'OtherIncome',
          referenceTypeFormatted: 'OtherIncome',
          transactionNumber: 'TRX-1',
          referenceNumber: null,
          reconciledLineId: null,
        },
      ],
    });

    const rows = new GetBankAccountTransactions(
      repo,
      {
        ...getBankAccountTransactionsDefaultQuery(),
        accountId: 1,
      } as any,
      i18nMock,
    ).reportData();

    expect(rows[0].runningBalance).toBe(70);
    expect(rows[1].runningBalance).toBe(100);
  });

  it('computes positive normal-signed running balance for credit-normal accounts (Credit Card / Liability / Income / Equity)', () => {
    const repo = buildRepo({
      accountNormal: 'credit',
      // Newest: payment (debit 30), Older: charge (credit 100) => net +70 owed
      openingBalance: 70,
      transactions: [
        {
          date: '2026-01-10',
          credit: 0,
          debit: 30,
          referenceId: 2,
          referenceType: 'TransferFromAccount',
          referenceTypeFormatted: 'TransferFromAccount',
          transactionNumber: 'TRX-2',
          referenceNumber: null,
          reconciledLineId: null,
        },
        {
          date: '2026-01-05',
          credit: 100,
          debit: 0,
          referenceId: 1,
          referenceType: 'Expense',
          referenceTypeFormatted: 'Expense',
          transactionNumber: 'TRX-1',
          referenceNumber: null,
          reconciledLineId: null,
        },
      ],
    });

    const rows = new GetBankAccountTransactions(
      repo,
      {
        ...getBankAccountTransactionsDefaultQuery(),
        accountId: 2,
      } as any,
      i18nMock,
    ).reportData();

    expect(rows[0].runningBalance).toBe(70);
    expect(rows[1].runningBalance).toBe(100);
  });

  it('selects real column accountType (not virtual accountNormal) in initAccountNormal', async () => {
    const select = jest.fn().mockReturnThis();
    const findById = jest.fn().mockResolvedValue({
      accountType: 'credit-card',
      accountNormal: 'credit',
    });
    const accountModel = (() => ({
      query: () => ({ select, findById }),
    })) as any;

    const repo = new GetBankAccountTransactionsRepository(
      accountModel,
      jest.fn() as any,
      jest.fn() as any,
      jest.fn() as any,
    );
    repo.setQuery({
      ...getBankAccountTransactionsDefaultQuery(),
      accountId: 42,
    } as any);

    await repo.initAccountNormal();

    expect(select).toHaveBeenCalledWith('accountType');
    expect(findById).toHaveBeenCalledWith(42);
    expect(repo.accountNormal).toBe('credit');
  });
});

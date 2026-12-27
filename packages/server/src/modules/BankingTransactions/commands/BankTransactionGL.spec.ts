import { sumBy } from 'lodash';
import { AccountNormal } from '@/modules/Accounts/Accounts.types';
import { BankTransaction } from '../models/BankTransaction';
import { BankTransactionGL } from './BankTransactionGL';

const buildBankTransaction = (overrides: Record<string, any> = {}) => {
  const model = new BankTransaction();
  Object.assign(model, {
    id: 1,
    date: new Date('2026-01-15'),
    currencyCode: 'USD',
    exchangeRate: 1,
    amount: 100,
    transactionType: 'OtherIncome',
    transactionNumber: 'TRX-001',
    referenceNo: 'REF-1',
    description: 'Header description',
    cashflowAccountId: 10,
    creditAccountId: 20,
    branchId: 1,
    userId: 1,
    cashflowAccount: {
      id: 10,
      accountNormal: AccountNormal.DEBIT,
    },
    creditAccount: {
      id: 20,
      accountNormal: AccountNormal.CREDIT,
    },
    ...overrides,
  });
  return model;
};

describe('BankTransactionGL', () => {
  it('posts a balanced single-line Money In transaction when entries are omitted', () => {
    const tx = buildBankTransaction({
      transactionType: 'OtherIncome',
      amount: 250,
    });
    const entries = new BankTransactionGL(tx).getCashflowLedger().getEntries();

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      accountId: 10,
      debit: 250,
      credit: 0,
      index: 1,
      accountNormal: AccountNormal.DEBIT,
      note: 'Header description',
    });
    expect(entries[1]).toMatchObject({
      accountId: 20,
      debit: 0,
      credit: 250,
      index: 2,
      accountNormal: AccountNormal.CREDIT,
      note: 'Header description',
    });
    expect(sumBy(entries, 'debit')).toBeCloseTo(sumBy(entries, 'credit'), 2);
  });

  it('posts a balanced single-line Money Out transaction when entries are empty', () => {
    const tx = buildBankTransaction({
      transactionType: 'OtherExpense',
      amount: 120,
      entries: [],
      creditAccount: {
        id: 30,
        accountNormal: AccountNormal.DEBIT,
      },
      creditAccountId: 30,
    });
    const entries = new BankTransactionGL(tx).getCashflowLedger().getEntries();

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      accountId: 10,
      debit: 0,
      credit: 120,
      index: 1,
    });
    expect(entries[1]).toMatchObject({
      accountId: 30,
      debit: 120,
      credit: 0,
      index: 2,
    });
    expect(sumBy(entries, 'debit')).toBeCloseTo(sumBy(entries, 'credit'), 2);
  });

  it('posts balanced GL entries for a split Money In (deposit) transaction', () => {
    const tx = buildBankTransaction({
      transactionType: 'OtherIncome',
      amount: 100,
      creditAccountId: 20,
      entries: [
        {
          id: 1,
          cashflowAccountId: 10,
          creditAccountId: 20,
          amount: 60.25,
          description: 'Consulting fees',
          index: 1,
          creditAccount: { id: 20, accountNormal: AccountNormal.CREDIT },
        },
        {
          id: 2,
          cashflowAccountId: 10,
          creditAccountId: 21,
          amount: 39.75,
          description: null,
          index: 2,
          creditAccount: { id: 21, accountNormal: AccountNormal.CREDIT },
        },
      ],
    });
    const entries = new BankTransactionGL(tx).getCashflowLedger().getEntries();

    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({
      accountId: 10,
      debit: 100,
      credit: 0,
      index: 1,
      accountNormal: AccountNormal.DEBIT,
    });
    expect(entries[1]).toMatchObject({
      accountId: 20,
      debit: 0,
      credit: 60.25,
      index: 2,
      note: 'Consulting fees',
      accountNormal: AccountNormal.CREDIT,
    });
    expect(entries[2]).toMatchObject({
      accountId: 21,
      debit: 0,
      credit: 39.75,
      index: 3,
      note: 'Header description',
      accountNormal: AccountNormal.CREDIT,
    });
    expect(sumBy(entries, 'debit')).toBeCloseTo(100, 2);
    expect(sumBy(entries, 'credit')).toBeCloseTo(100, 2);
  });

  it('posts balanced GL entries for a split Money Out (withdrawal) transaction with exchange rate', () => {
    const tx = buildBankTransaction({
      transactionType: 'OtherExpense',
      amount: 150,
      exchangeRate: 1.5,
      creditAccountId: 30,
      entries: [
        {
          id: 1,
          cashflowAccountId: 10,
          creditAccountId: 30,
          amount: 50,
          description: 'Software',
          index: 1,
          creditAccount: { id: 30, accountNormal: AccountNormal.DEBIT },
        },
        {
          id: 2,
          cashflowAccountId: 10,
          creditAccountId: 31,
          amount: 70,
          description: 'Office supplies',
          index: 2,
          creditAccount: { id: 31, accountNormal: AccountNormal.DEBIT },
        },
        {
          id: 3,
          cashflowAccountId: 10,
          creditAccountId: 32,
          amount: 30,
          description: 'Shipping',
          index: 3,
          creditAccount: { id: 32, accountNormal: AccountNormal.DEBIT },
        },
      ],
    });
    const entries = new BankTransactionGL(tx).getCashflowLedger().getEntries();

    expect(entries).toHaveLength(4);
    expect(entries[0]).toMatchObject({
      accountId: 10,
      debit: 0,
      credit: 225,
      index: 1,
    });
    expect(entries[1]).toMatchObject({
      accountId: 30,
      debit: 75,
      credit: 0,
      index: 2,
      note: 'Software',
    });
    expect(entries[2]).toMatchObject({
      accountId: 31,
      debit: 105,
      credit: 0,
      index: 3,
      note: 'Office supplies',
    });
    expect(entries[3]).toMatchObject({
      accountId: 32,
      debit: 45,
      credit: 0,
      index: 4,
      note: 'Shipping',
    });
    expect(sumBy(entries, 'debit')).toBeCloseTo(225, 2);
    expect(sumBy(entries, 'credit')).toBeCloseTo(225, 2);
  });

  it('absorbs multi-currency rounding drift on the final split line so debits equal credits exactly', () => {
    const tx = buildBankTransaction({
      transactionType: 'OtherIncome',
      amount: 0.1,
      exchangeRate: 1.01,
      creditAccountId: 20,
      entries: [
        {
          id: 1,
          cashflowAccountId: 10,
          creditAccountId: 20,
          amount: 0.05,
          description: 'Line 1',
          index: 1,
          creditAccount: { id: 20, accountNormal: AccountNormal.CREDIT },
        },
        {
          id: 2,
          cashflowAccountId: 10,
          creditAccountId: 21,
          amount: 0.05,
          description: 'Line 2',
          index: 2,
          creditAccount: { id: 21, accountNormal: AccountNormal.CREDIT },
        },
      ],
    });
    const entries = new BankTransactionGL(tx).getCashflowLedger().getEntries();

    expect(entries).toHaveLength(3);
    expect(entries[0].debit).toBe(0.101);
    expect(entries[1].credit).toBe(0.051);
    expect(entries[2].credit).toBe(0.05);
    expect(sumBy(entries, 'debit')).toBe(sumBy(entries, 'credit'));
  });
});

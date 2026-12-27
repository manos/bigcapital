import { ILedgerEntry } from '@/modules/Ledger/types/Ledger.types';
import { BankTransaction } from '../models/BankTransaction';
import { transformCashflowTransactionType } from '../utils';
import { Ledger } from '@/modules/Ledger/Ledger';

const round3 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 1000) / 1000;

export class BankTransactionGL {
  private bankTransactionModel: BankTransaction;
  /**
   * @param {BankTransaction} bankTransactionModel - The bank transaction model.
   */
  constructor(bankTransactionModel: BankTransaction) {
    this.bankTransactionModel = bankTransactionModel;
  }

  /**
   * Retrieves the common entry of cashflow transaction.
   * @returns {Partial<ILedgerEntry>}
   */
  private get commonEntry() {
    const { entries: _entries, ..._transaction } = this.bankTransactionModel;

    return {
      date: this.bankTransactionModel.date,
      currencyCode: this.bankTransactionModel.currencyCode,
      exchangeRate: this.bankTransactionModel.exchangeRate,

      transactionType: 'CashflowTransaction',
      transactionId: this.bankTransactionModel.id,
      transactionNumber: this.bankTransactionModel.transactionNumber,
      transactionSubType: transformCashflowTransactionType(
        this.bankTransactionModel.transactionType,
      ),
      referenceNumber: this.bankTransactionModel.referenceNo,

      note: this.bankTransactionModel.description,

      branchId: this.bankTransactionModel.branchId,
      userId: this.bankTransactionModel.userId,
    };
  }

  /**
   * Retrieves the cashflow debit GL entry.
   * @returns {ILedgerEntry}
   */
  private get cashflowDebitGLEntry(): ILedgerEntry {
    const commonEntry = this.commonEntry;

    return {
      ...commonEntry,
      accountId: this.bankTransactionModel.cashflowAccountId,
      credit: this.bankTransactionModel.isCashCredit
        ? this.bankTransactionModel.localAmount
        : 0,
      debit: this.bankTransactionModel.isCashDebit
        ? this.bankTransactionModel.localAmount
        : 0,
      accountNormal: this.bankTransactionModel?.cashflowAccount?.accountNormal,
      index: 1,
    };
  }

  /**
   * Retrieves the cashflow credit GL entry.
   * @returns {ILedgerEntry}
   */
  private get cashflowCreditGLEntry(): ILedgerEntry {
    return {
      ...this.commonEntry,
      credit: this.bankTransactionModel.isCashDebit
        ? this.bankTransactionModel.localAmount
        : 0,
      debit: this.bankTransactionModel.isCashCredit
        ? this.bankTransactionModel.localAmount
        : 0,
      accountId: this.bankTransactionModel.creditAccountId,
      accountNormal: this.bankTransactionModel.creditAccount.accountNormal,
      index: 2,
    };
  }

  /**
   * Retrieves the cashflow transaction GL entry.
   * @returns {ILedgerEntry[]}
   */
  private getJournalEntries(): ILedgerEntry[] {
    const entries = this.bankTransactionModel.entries;

    if (entries && entries.length > 0) {
      const exchangeRate = this.bankTransactionModel.exchangeRate || 1;
      const totalLocalAmount = round3(this.bankTransactionModel.localAmount);
      const commonEntry = this.commonEntry;

      const bankEntry: ILedgerEntry = {
        ...commonEntry,
        accountId: this.bankTransactionModel.cashflowAccountId,
        credit: this.bankTransactionModel.isCashCredit ? totalLocalAmount : 0,
        debit: this.bankTransactionModel.isCashDebit ? totalLocalAmount : 0,
        accountNormal:
          this.bankTransactionModel?.cashflowAccount?.accountNormal,
        index: 1,
      };

      let previousLinesSum = 0;
      const lineEntries: ILedgerEntry[] = entries.map((entry, idx) => {
        const isLast = idx === entries.length - 1;
        const lineLocalAmount = isLast
          ? round3(totalLocalAmount - previousLinesSum)
          : round3(entry.amount * exchangeRate);
        previousLinesSum = round3(previousLinesSum + lineLocalAmount);

        return {
          ...commonEntry,
          note: entry.description || commonEntry.note,
          credit: this.bankTransactionModel.isCashDebit ? lineLocalAmount : 0,
          debit: this.bankTransactionModel.isCashCredit ? lineLocalAmount : 0,
          accountId: entry.creditAccountId,
          accountNormal: entry.creditAccount?.accountNormal,
          index: idx + 2,
        };
      });
      return [bankEntry, ...lineEntries];
    }

    const debitEntry = this.cashflowDebitGLEntry;
    const creditEntry = this.cashflowCreditGLEntry;

    return [debitEntry, creditEntry];
  }

  /**
   * Retrieves the cashflow GL ledger.
   * @returns {Ledger}
   */
  public getCashflowLedger() {
    const entries = this.getJournalEntries();

    return new Ledger(entries);
  }
}

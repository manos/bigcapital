import { Injectable } from '@nestjs/common';
import { includes, camelCase, upperFirst, sumBy } from 'lodash';
import { ACCOUNT_TYPE } from '@/constants/accounts';
import { getCashflowTransactionType } from '../utils';
import {
  CASHFLOW_DIRECTION,
  CASHFLOW_TRANSACTION_TYPE,
  ERRORS,
} from '../constants';
import { Account } from '@/modules/Accounts/models/Account.model';
import { ServiceError } from '@/modules/Items/ServiceError';
import { BankTransaction } from '../models/BankTransaction';
import { UncategorizedBankTransaction } from '../models/UncategorizedBankTransaction';

const CASHFLOW_ACCOUNT_TYPES = [
  ACCOUNT_TYPE.BANK,
  ACCOUNT_TYPE.CASH,
  ACCOUNT_TYPE.CREDIT_CARD,
];

const hasAtMostTwoDecimals = (value: number): boolean =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value > 0 &&
  Number(value.toFixed(2)) === value;

@Injectable()
export class CommandBankTransactionValidator {
  /** Checks that the cashflow source account is a bank, cash, or credit card account. */
  public validateCashflowAccountType = (cashflowAccount: Account): void => {
    if (!includes(CASHFLOW_ACCOUNT_TYPES, cashflowAccount.accountType)) {
      throw new ServiceError(ERRORS.CASHFLOW_ACCOUNTS_HAS_INVALID_TYPE);
    }
  };

  /** Checks that the cashflow type allows the selected credit account. */
  public validateCreditAccountWithCashflowType = (
    creditAccount: Account,
    cashflowTransactionType: CASHFLOW_TRANSACTION_TYPE,
  ): void => {
    const transactionTypeMeta = getCashflowTransactionType(
      cashflowTransactionType,
    );
    const noneCashflowAccount = !includes(
      transactionTypeMeta.creditType,
      creditAccount.accountType,
    );
    if (noneCashflowAccount) {
      throw new ServiceError(ERRORS.CREDIT_ACCOUNTS_HAS_INVALID_TYPE);
    }
  };

  /** Returns the normalized cashflow type or rejects an unknown type. */
  public validateCashflowTransactionType = (transactionType: string) => {
    const transformedType = upperFirst(
      camelCase(transactionType),
    ) as CASHFLOW_TRANSACTION_TYPE;

    // Retrieve the given transaction type meta.
    const transactionTypeMeta = getCashflowTransactionType(transformedType);

    // Throw service error in case not the found the given transaction type.
    if (!transactionTypeMeta) {
      throw new ServiceError(ERRORS.CASHFLOW_TRANSACTION_TYPE_INVALID);
    }
    return transformedType;
  };

  /** Rejects a cashflow unless it is marked as uncategorized. */
  public validateTransactionShouldCategorized(
    cashflowTransaction: BankTransaction,
  ) {
    if (!cashflowTransaction.uncategorize) {
      throw new ServiceError(ERRORS.TRANSACTION_ALREADY_CATEGORIZED);
    }
  }

  /** Rejects a batch if any feed row is flagged as categorized or has a reference. */
  public validateTransactionsShouldNotCategorized(
    cashflowTransactions: Array<UncategorizedBankTransaction>,
  ) {
    const categorized = cashflowTransactions.filter(
      (t) =>
        t.categorized ||
        t.categorizeRefId != null ||
        t.categorizeRefType != null,
    );

    if (categorized?.length > 0) {
      throw new ServiceError(ERRORS.TRANSACTION_ALREADY_CATEGORIZED, '', {
        ids: categorized.map((t) => t.id),
      });
    }
  }

  /** Validates split entries count, 2-decimal positive amounts, distinct accounts, and cent-exact sum match. */
  public validateSplitEntries = (
    entries: Array<{
      creditAccountId: number;
      amount: number;
      description?: string;
    }>,
    transactionAmount: number,
    cashflowAccountId?: number,
  ): void => {
    if (!Array.isArray(entries) || entries.length < 2) {
      throw new ServiceError(ERRORS.SPLIT_ENTRIES_MIN_TWO);
    }
    if (!hasAtMostTwoDecimals(transactionAmount)) {
      throw new ServiceError(ERRORS.SPLIT_ENTRY_AMOUNT_INVALID);
    }
    for (const entry of entries) {
      if (!hasAtMostTwoDecimals(entry.amount)) {
        throw new ServiceError(ERRORS.SPLIT_ENTRY_AMOUNT_INVALID);
      }
      if (
        cashflowAccountId != null &&
        entry.creditAccountId === cashflowAccountId
      ) {
        throw new ServiceError(ERRORS.SPLIT_ENTRY_SAME_AS_CASHFLOW_ACCOUNT);
      }
    }
    const entriesCents = entries.reduce(
      (acc, entry) => acc + Math.round(entry.amount * 100),
      0,
    );
    const transactionCents = Math.round(transactionAmount * 100);
    if (entriesCents !== transactionCents) {
      throw new ServiceError(ERRORS.SPLIT_ENTRIES_SUM_MISMATCH);
    }
  };

  /** Checks that the cashflow direction matches the net amount of the feed rows. */
  public validateUncategorizeTransactionType(
    uncategorizeTransactions: Array<UncategorizedBankTransaction>,
    transactionType: string,
  ) {
    const amount = sumBy(uncategorizeTransactions, 'amount');
    const isDepositTransaction = amount > 0;
    const isWithdrawalTransaction = amount <= 0;

    const type = getCashflowTransactionType(
      transactionType as CASHFLOW_TRANSACTION_TYPE,
    );
    if (
      (type.direction === CASHFLOW_DIRECTION.IN && isDepositTransaction) ||
      (type.direction === CASHFLOW_DIRECTION.OUT && isWithdrawalTransaction)
    ) {
      return;
    }
    throw new ServiceError(ERRORS.UNCATEGORIZED_TRANSACTION_TYPE_INVALID);
  }
}

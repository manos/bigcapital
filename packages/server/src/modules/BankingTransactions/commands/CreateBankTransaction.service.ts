import { Inject, Injectable } from '@nestjs/common';
import { pick } from 'lodash';
import { Knex } from 'knex';
import * as composeAsync from 'async/compose';
import { CASHFLOW_TRANSACTION_TYPE } from '../constants';
import { transformCashflowTransactionType } from '../utils';
import { CommandBankTransactionValidator } from './CommandCasflowValidator.service';
import { BankTransactionAutoIncrement } from './BankTransactionAutoIncrement.service';
import { UnitOfWork } from '@/modules/Tenancy/TenancyDB/UnitOfWork.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BranchTransactionDTOTransformer } from '@/modules/Branches/integrations/BranchTransactionDTOTransform';
import { events } from '@/common/events/events';
import { Account } from '@/modules/Accounts/models/Account.model';
import { BankTransaction } from '../models/BankTransaction';
import {
  ICommandCashflowCreatedPayload,
  ICommandCashflowCreatingPayload,
} from '../types/BankingTransactions.types';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { CreateBankTransactionDto } from '../dtos/CreateBankTransaction.dto';
import { formatDateFields } from '@/utils/format-date-fields';

@Injectable()
export class CreateBankTransactionService {
  constructor(
    private validator: CommandBankTransactionValidator,
    private uow: UnitOfWork,
    private eventPublisher: EventEmitter2,
    private autoIncrement: BankTransactionAutoIncrement,
    private branchDTOTransform: BranchTransactionDTOTransformer,

    @Inject(BankTransaction.name)
    private bankTransactionModel: TenantModelProxy<typeof BankTransaction>,

    @Inject(Account.name)
    private accountModel: TenantModelProxy<typeof Account>,
  ) {}

  /** Validates the requested cashflow type and its credit account(s). */
  public authorize = async (
    newCashflowTransactionDTO: CreateBankTransactionDto,
    creditAccounts: Account | Account[],
  ) => {
    const transactionType = transformCashflowTransactionType(
      newCashflowTransactionDTO.transactionType,
    );
    // Validates the cashflow transaction type.
    this.validator.validateCashflowTransactionType(transactionType);

    const accountsList = Array.isArray(creditAccounts)
      ? creditAccounts
      : [creditAccounts];

    for (const creditAccount of accountsList) {
      this.validator.validateCreditAccountWithCashflowType(
        creditAccount,
        transactionType as CASHFLOW_TRANSACTION_TYPE,
      );
    }
  };

  /** Builds the cashflow record using the account currency and numbering settings. */
  private transformCashflowTransactionDTO = async (
    newCashflowTransactionDTO: CreateBankTransactionDto,
    cashflowAccount: Account,
    userId: number,
    trx?: Knex.Transaction,
  ): Promise<BankTransaction> => {
    const amount = newCashflowTransactionDTO.amount;
    const hasSplitEntries =
      Array.isArray(newCashflowTransactionDTO.entries) &&
      newCashflowTransactionDTO.entries.length > 0;

    const fromDTO = pick(newCashflowTransactionDTO, [
      'date',
      'referenceNo',
      'description',
      'transactionType',
      'exchangeRate',
      'cashflowAccountId',
      'creditAccountId',
      'branchId',
      'plaidTransactionId',
      'uncategorizedTransactionId',
    ]);
    const transactionNumber =
      newCashflowTransactionDTO.transactionNumber ||
      (await this.autoIncrement.getNextTransactionNumber(trx));

    const initialDTO = {
      amount,
      ...formatDateFields(fromDTO, ['date']),
      creditAccountId: hasSplitEntries
        ? newCashflowTransactionDTO.entries[0].creditAccountId
        : fromDTO.creditAccountId,
      transactionNumber,
      currencyCode: cashflowAccount.currencyCode,
      exchangeRate: fromDTO?.exchangeRate || 1,
      transactionType: transformCashflowTransactionType(
        fromDTO.transactionType,
      ),
      userId,
      ...(hasSplitEntries
        ? {
            entries: newCashflowTransactionDTO.entries.map((entry, idx) => ({
              cashflowAccountId: newCashflowTransactionDTO.cashflowAccountId,
              creditAccountId: entry.creditAccountId,
              amount: entry.amount,
              description: entry.description ?? null,
              index: idx + 1,
            })),
          }
        : {}),
      ...(newCashflowTransactionDTO.publish
        ? {
            publishedAt: new Date(),
          }
        : {}),
    };
    return composeAsync(this.branchDTOTransform.transformDTO<BankTransaction>)(
      initialDTO,
    ) as BankTransaction;
  };

  /** Creates a cashflow in the caller's transaction or starts one if needed. */
  public newCashflowTransaction = async (
    newTransactionDTO: CreateBankTransactionDto,
    userId?: number,
    trx?: Knex.Transaction,
  ): Promise<BankTransaction> => {
    // Retrieves the cashflow account or throw not found error.
    const cashflowAccount = await this.accountModel()
      .query(trx)
      .findById(newTransactionDTO.cashflowAccountId)
      .throwIfNotFound();

    this.validator.validateCashflowAccountType(cashflowAccount);

    const isSplitProvided = newTransactionDTO.entries !== undefined;

    if (isSplitProvided) {
      this.validator.validateSplitEntries(
        newTransactionDTO.entries,
        newTransactionDTO.amount,
        newTransactionDTO.cashflowAccountId,
      );
      const uniqueAccountIds = Array.from(
        new Set(
          newTransactionDTO.entries.map((entry) => entry.creditAccountId),
        ),
      );
      const creditAccounts: Account[] = [];
      for (const accountId of uniqueAccountIds) {
        const account = await this.accountModel()
          .query(trx)
          .findById(accountId)
          .throwIfNotFound();
        creditAccounts.push(account);
      }
      await this.authorize(newTransactionDTO, creditAccounts);
    } else {
      // Retrieves the credit account or throw not found error.
      const creditAccount = await this.accountModel()
        .query(trx)
        .findById(newTransactionDTO.creditAccountId)
        .throwIfNotFound();

      // Authorize before creating cashflow transaction.
      await this.authorize(newTransactionDTO, creditAccount);
    }

    // Transformes owner contribution DTO to cashflow transaction.
    const cashflowTransactionObj = await this.transformCashflowTransactionDTO(
      newTransactionDTO,
      cashflowAccount,
      userId,
      trx,
    );
    // Creates a new cashflow transaction under UOW envirement.
    return this.uow.withTransaction(async (trx: Knex.Transaction) => {
      // Triggers `onCashflowTransactionCreate` event.
      await this.eventPublisher.emitAsync(
        events.cashflow.onTransactionCreating,
        {
          trx,
          newTransactionDTO,
        } as ICommandCashflowCreatingPayload,
      );
      // Inserts cashflow owner contribution transaction.
      const cashflowTransaction = await this.bankTransactionModel()
        .query(trx)
        .upsertGraph(cashflowTransactionObj);

      // Triggers `onCashflowTransactionCreated` event.
      await this.eventPublisher.emitAsync(
        events.cashflow.onTransactionCreated,
        {
          newTransactionDTO,
          cashflowTransaction,
          trx,
        } as ICommandCashflowCreatedPayload,
      );
      return cashflowTransaction;
    }, trx);
  };
}

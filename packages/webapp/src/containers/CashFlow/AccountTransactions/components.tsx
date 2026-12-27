import {
  Classes,
  Intent,
  Menu,
  MenuDivider,
  MenuItem,
  Tag,
  Tooltip,
} from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import { useAccountTransactionsContext } from './AccountTransactionsProvider';
import { bankFeedReferenceColumn } from './components/bankFeedColumns';
import { getRegisterAmountColumnLabels } from './utils';
import type { BankingTransactionResponse } from '@bigcapital/sdk-ts';
import type { BP_TableProps } from '@bigcapitalhq/blueprintjs-react-table';
import { Group, Icon } from '@/components';
import { FinancialLoadingBar } from '@/containers/FinancialStatements/FinancialLoadingBar';
import { safeCallback } from '@/utils';

// Manual ledger entries have no feed ID even though the SDK declares a number.
export type AccountTransactionRow = Omit<
  BankingTransactionResponse,
  'uncategorizedTransactionId'
> & {
  uncategorizedTransactionId: number | null;
};

interface ActionsMenuPayload {
  onUncategorize: (row: AccountTransactionRow) => void;
  onUnmatch: (row: AccountTransactionRow) => void;
  onEdit?: (row: AccountTransactionRow) => void;
  onDelete?: (row: AccountTransactionRow) => void;
  canUncategorize?: boolean;
  canUnmatch?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

interface ActionsMenuProps {
  row: { original: AccountTransactionRow };
  payload: ActionsMenuPayload;
}

/** Shows account-level loading progress above the register. */
export function AccountTransactionsLoadingBar() {
  const {
    isBankAccountMetaSummaryFetching,
    isCurrentAccountFetching,
    isCashFlowAccountsFetching,
  } = useAccountTransactionsContext();

  const isLoading =
    isCashFlowAccountsFetching ||
    isCurrentAccountFetching ||
    isBankAccountMetaSummaryFetching;

  if (isLoading) {
    return <FinancialLoadingBar />;
  }
  return null;
}

/** Offers available feed, edit, and delete actions for a register row. */
export function ActionsMenu({
  payload: {
    onUncategorize,
    onUnmatch,
    onEdit,
    onDelete,
    canUncategorize = false,
    canUnmatch = false,
    canEdit = false,
    canDelete = false,
  },
  row: { original },
}: ActionsMenuProps) {
  const hasFeedAction = canUncategorize || canUnmatch;
  const hasMutationAction = canEdit || canDelete;

  return (
    <Menu>
      {canUncategorize && (
        <MenuItem
          icon={<Icon icon="reader-18" />}
          text={intl.get('cash_flow_transaction.uncategorize')}
          onClick={safeCallback(onUncategorize, original)}
        />
      )}
      {canUnmatch && (
        <MenuItem
          text={intl.get('cash_flow_transaction.unmatch')}
          icon={<Icon icon="unlink" iconSize={16} />}
          onClick={safeCallback(onUnmatch, original)}
        />
      )}
      {hasFeedAction && hasMutationAction && <MenuDivider />}
      {canEdit && onEdit && (
        <MenuItem
          icon={<Icon icon="pen-18" />}
          text={intl.get('edit')}
          onClick={safeCallback(onEdit, original)}
        />
      )}
      {canDelete && onDelete && (
        <MenuItem
          icon={<Icon icon="trash-16" iconSize={16} />}
          text={intl.get('delete')}
          intent={Intent.DANGER}
          onClick={safeCallback(onDelete, original)}
        />
      )}
    </Menu>
  );
}

/** Shows the ledger line's reconciliation tag before the bank feed status. */
function allTransactionsStatusAccessor(transaction: AccountTransactionRow) {
  const { isReconciled, status } = transaction;
  const linked = status === 'categorized' || status === 'matched';
  const label = intl.get(
    isReconciled
      ? 'report.reconciliation_status.reconciled'
      : 'report.reconciliation_status.unreconciled',
  );

  return (
    <Group spacing={6} noWrap>
      <Tooltip content={label}>
        <Tag
          minimal
          intent={isReconciled ? Intent.SUCCESS : Intent.WARNING}
          aria-label={label}
        >
          {isReconciled ? 'R' : 'U'}
        </Tag>
      </Tooltip>
      <Tag
        intent={linked ? Intent.SUCCESS : Intent.NONE}
        minimal={status === 'categorized' || status === 'manual'}
      >
        {transaction.formattedStatus}
      </Tag>
    </Group>
  );
}

/** Retrieves the account transactions table columns. */
export function useAccountTransactionsColumns() {
  const { currentAccount } = useAccountTransactionsContext();
  const accountType = currentAccount?.accountType;

  return React.useMemo<BP_TableProps<AccountTransactionRow>['columns']>(
    /** Sorts the register by raw dates and amounts while displaying the server's formatting. */
    () => {
      const { depositLabel, withdrawalLabel } =
        getRegisterAmountColumnLabels(accountType);

      return [
        {
          accessorKey: 'date',
          header: intl.get('date'),
          size: 120,
          /** Displays the configured transaction date format. */
          cell: ({ row }) => row.original.formattedDate,
        },
        {
          id: 'type',
          accessorKey: 'formattedTransactionType',
          header: intl.get('type'),
          size: 140,
        },
        {
          id: 'transaction_number',
          accessorKey: 'transactionNumber',
          header: 'Transaction #',
          size: 150,
          meta: { bodyCellInnerClassName: Classes.TEXT_MUTED },
        },
        {
          ...bankFeedReferenceColumn,
          accessorKey: 'referenceNumber',
        },
        {
          accessorKey: 'status',
          header: intl.get('status'),
          size: 150,
          /** Keeps both tags separate from the sortable feed status. */
          cell: ({ row }) => allTransactionsStatusAccessor(row.original),
        },
        {
          accessorKey: 'deposit',
          header: depositLabel,
          size: 140,
          meta: { textAlign: 'right', tabularNums: true },
          /** Shows the formatted deposit/debit or a blank for withdrawals/credits. */
          cell: ({ row }) => row.original.formattedDeposit,
        },
        {
          accessorKey: 'withdrawal',
          header: withdrawalLabel,
          size: 150,
          meta: { textAlign: 'right', tabularNums: true },
          /** Shows the formatted withdrawal/credit or a blank for deposits/debits. */
          cell: ({ row }) => row.original.formattedWithdrawal,
        },
        {
          id: 'running_balance',
          accessorKey: 'runningBalance',
          header: intl.get('banking.label.running_balance'),
          size: 185,
          meta: { textAlign: 'right', tabularNums: true },
          /** Preserves the balance calculated for this posting in ledger order. */
          cell: ({ row }) => row.original.formattedRunningBalance,
        },
      ];
    },
    [accountType],
  );
}

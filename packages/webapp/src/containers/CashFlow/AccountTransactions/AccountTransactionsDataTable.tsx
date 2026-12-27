import { Intent } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import intl from 'react-intl-universal';
import { useHistory, useLocation } from 'react-router-dom';
import {
  showBankTransactionError,
  useUnmatchBankTransaction,
} from '../transactionActions';
import { withBanking } from '../withBanking';
import { withBankingActions } from '../withBankingActions';
import { useAccountTransactionsAllContext } from './AccountTransactionsAllBoot';
import { useAccountTransactionsColumns, ActionsMenu } from './components';
import { BankFeedTable } from './components/BankFeedTable';
import { useAccountTransactionSelection } from './useAccountTransactionSelection';
import {
  getRegisterTransactionActions,
  handleCashFlowTransactionType,
} from './utils';
import type { AccountTransactionRow } from './components';
import type { WithBankingProps } from '../withBanking';
import type { WithBankingActionsProps } from '../withBankingActions';
import type { WithAlertActionsProps } from '@/containers/Alert/withAlertActions';
import type { WithDrawerActionsProps } from '@/containers/Drawer/withDrawerActions';
import { AppToaster, FormattedMessage as T } from '@/components';
import { withAlertActions } from '@/containers/Alert/withAlertActions';
import { withDrawerActions } from '@/containers/Drawer/withDrawerActions';
import { useUncategorizeTransaction } from '@/hooks/query';
import { useAbilityContext } from '@/hooks/utils/useAbilityContext';

interface AccountTransactionsDataTableProps
  extends Pick<WithDrawerActionsProps, 'openDrawer'>,
    Pick<WithAlertActionsProps, 'openAlert'>,
    Pick<WithBankingProps, 'categorizedTransactionsSelected'>,
    Pick<WithBankingActionsProps, 'setCategorizedTransactionsSelected'> {}

/** Renders the account register with transaction details and bank feed actions. */
function AccountTransactionsDataTableInner({
  // #withDrawerActions
  openDrawer,

  // #withAlertActions
  openAlert,

  // #withBanking
  categorizedTransactionsSelected,

  // #withBankingActions
  setCategorizedTransactionsSelected,
}: AccountTransactionsDataTableProps) {
  const history = useHistory();
  const location = useLocation();
  const ability = useAbilityContext();

  // Retrieve table columns.
  const columns = useAccountTransactionsColumns();

  // Retrieve list context.
  const {
    cashflowTransactions,
    isCashFlowTransactionsLoading,
    isCashFlowTransactionsFetching,
  } = useAccountTransactionsAllContext();

  const { mutateAsync: uncategorizeTransaction } = useUncategorizeTransaction();
  const { unmatch } = useUnmatchBankTransaction();
  const selection = useAccountTransactionSelection(
    cashflowTransactions,
    categorizedTransactionsSelected,
    setCategorizedTransactionsSelected,
  );

  /** Opens the selected transaction's details from the clicked cell. */
  const handleCellClick = (transaction: AccountTransactionRow) => {
    handleCashFlowTransactionType(transaction, openDrawer);
  };

  /** Removes the match for the selected feed entry. */
  const handleUnmatchTransaction = (transaction: AccountTransactionRow) => {
    if (transaction.uncategorizedTransactionId == null) return;
    unmatch(transaction.uncategorizedTransactionId);
  };

  /** Restores the linked feed entries or reports why the posting is locked. */
  const handleUncategorizeTransaction = async (
    transaction: AccountTransactionRow,
  ) => {
    if (transaction.uncategorizedTransactionId == null) return;
    try {
      await uncategorizeTransaction(transaction.uncategorizedTransactionId);
      AppToaster.show({
        message: intl.get('cash_flow_transaction.uncategorized'),
        intent: Intent.SUCCESS,
      });
    } catch (error) {
      showBankTransactionError(error);
    }
  };

  /** Navigates to the transaction's edit page and remembers the register URL for return. */
  const handleEditTransaction = (transaction: AccountTransactionRow) => {
    const actions = getRegisterTransactionActions(transaction);
    if (!actions.editPath) return;
    history.push({
      pathname: actions.editPath,
      state: { returnTo: location.pathname + location.search },
    });
  };

  /** Opens the confirmation alert for deleting the selected transaction. */
  const handleDeleteTransaction = (transaction: AccountTransactionRow) => {
    const actions = getRegisterTransactionActions(transaction);
    if (!actions.deleteAlert) return;
    openAlert(actions.deleteAlert.name, actions.deleteAlert.payload);
  };

  /** Shows a row menu when any feed, edit, or delete action is available. */
  const renderMenu = (row: { original: AccountTransactionRow }) => {
    const { status, uncategorizedTransactionId } = row.original;
    const canUncategorize =
      status === 'categorized' && uncategorizedTransactionId != null;
    const canUnmatch =
      status === 'matched' && uncategorizedTransactionId != null;

    const actions = getRegisterTransactionActions(row.original);
    const canEdit = Boolean(
      actions.editPath &&
        actions.editPermission &&
        ability.can(
          actions.editPermission.action,
          actions.editPermission.subject,
        ),
    );
    const canDelete = Boolean(
      actions.deleteAlert &&
        actions.deletePermission &&
        ability.can(
          actions.deletePermission.action,
          actions.deletePermission.subject,
        ),
    );

    if (!canUncategorize && !canUnmatch && !canEdit && !canDelete) {
      return null;
    }

    return (
      <ActionsMenu
        row={row}
        payload={{
          onUncategorize: handleUncategorizeTransaction,
          onUnmatch: handleUnmatchTransaction,
          onEdit: handleEditTransaction,
          onDelete: handleDeleteTransaction,
          canUncategorize,
          canUnmatch,
          canEdit,
          canDelete,
        }}
      />
    );
  };

  return (
    <BankFeedTable<AccountTransactionRow>
      feed="all"
      columns={columns}
      data={cashflowTransactions}
      {...selection}
      loading={isCashFlowTransactionsLoading}
      fetching={isCashFlowTransactionsFetching}
      renderMenu={renderMenu}
      onTransactionClick={handleCellClick}
      noResults={<T id="cash_flow.account_transactions.no_results" />}
    />
  );
}

export const AccountTransactionsDataTable = FF.pipe(
  AccountTransactionsDataTableInner,
  withBanking(
    /** Reads the source IDs selected for bulk uncategorization. */
    ({ categorizedTransactionsSelected }) => ({
      categorizedTransactionsSelected,
    }),
  ),
  withBankingActions,
  withAlertActions,
  withDrawerActions,
);

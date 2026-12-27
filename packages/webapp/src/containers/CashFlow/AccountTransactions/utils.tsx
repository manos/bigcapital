import {
  Button,
  PopoverInteractionKind,
  MenuItem,
  Position,
} from '@blueprintjs/core';
import { Select } from '@blueprintjs/select';
import React from 'react';
import intl from 'react-intl-universal';
import type { ItemRenderer } from '@blueprintjs/select';
import { Icon } from '@/components';
import {
  AbilitySubject,
  BillAction,
  CashflowAction,
  CreditNoteAction,
  ExpenseAction,
  ManualJournalAction,
  PaymentMadeAction,
  PaymentReceiveAction,
  SaleInvoiceAction,
  SaleReceiptAction,
  VendorCreditAction,
} from '@/constants/abilityOption';
import { ACCOUNT_TYPE } from '@/constants/accountTypes';
import { DRAWERS } from '@/constants/drawers';
import { handleViewTransactionDetail } from '@/containers/FinancialStatements/utils/transactionDrawer';

export interface CashFlowMenuItem {
  name: string;
  label?: string;
  value?: string;
}

interface CashFlowMenuItemsProps {
  text: React.ReactNode;
  items: CashFlowMenuItem[];
  onItemSelect?: (item: CashFlowMenuItem) => void;
  buttonProps?: React.ComponentProps<typeof Button>;
}

export const CashFlowMenuItems = ({
  text,
  items,
  onItemSelect,
  buttonProps,
}: CashFlowMenuItemsProps) => {
  // Menu items renderer.
  const itemsRenderer: ItemRenderer<CashFlowMenuItem> = (
    item,
    { handleClick },
  ) => <MenuItem text={item.name} label={item.label} onClick={handleClick} />;

  const handleCashFlowMenuSelect = (item: CashFlowMenuItem) => {
    onItemSelect?.(item);
  };

  return (
    <Select
      items={items}
      itemRenderer={itemsRenderer}
      onItemSelect={handleCashFlowMenuSelect}
      popoverProps={{
        minimal: true,
        position: Position.BOTTOM_LEFT,
        interactionKind: PopoverInteractionKind.CLICK,
        modifiers: {
          offset: { options: { offset: [0, 4] } },
        },
      }}
      filterable={false}
    >
      <Button
        text={text}
        icon={<Icon icon={'plus-24'} iconSize={20} />}
        minimal={true}
        {...buttonProps}
      />
    </Select>
  );
};

interface CashFlowTransactionReference {
  referenceType: string;
  referenceId: number;
}

type OpenDrawer = (name: string, payload?: Record<string, unknown>) => void;

export const handleCashFlowTransactionType = (
  reference: CashFlowTransactionReference,
  openDrawer: OpenDrawer,
) => {
  return handleViewTransactionDetail(
    reference,
    openDrawer,
    DRAWERS.CASHFLOW_TRNASACTION_DETAILS,
  );
};

/**
 * Returns localized labels for the register's debit (`deposit`) and credit
 * (`withdrawal`) amount columns based on the selected account type.
 */
export function getRegisterAmountColumnLabels(accountType?: string): {
  depositLabel: string;
  withdrawalLabel: string;
} {
  if (
    !accountType ||
    accountType === ACCOUNT_TYPE.BANK ||
    accountType === ACCOUNT_TYPE.CASH
  ) {
    return {
      depositLabel: intl.get('banking.label.deposit'),
      withdrawalLabel: intl.get('banking.label.withdrawal'),
    };
  }
  if (accountType === ACCOUNT_TYPE.CREDIT_CARD) {
    return {
      depositLabel: intl.get('banking.label.payment_credit'),
      withdrawalLabel: intl.get('banking.label.charge'),
    };
  }
  if (
    accountType === ACCOUNT_TYPE.OTHER_CURRENT_LIABILITY ||
    accountType === ACCOUNT_TYPE.LOGN_TERM_LIABILITY ||
    accountType === ACCOUNT_TYPE.NON_CURRENT_LIABILITY
  ) {
    return {
      depositLabel: intl.get('banking.label.decrease'),
      withdrawalLabel: intl.get('banking.label.increase'),
    };
  }
  return {
    depositLabel: intl.get('banking.label.debit'),
    withdrawalLabel: intl.get('banking.label.credit'),
  };
}

export interface RegisterTransactionActions {
  editPath?: string;
  editPermission?: { action: string; subject: string };
  deleteAlert?: { name: string; payload: Record<string, unknown> };
  deletePermission?: { action: string; subject: string };
}

interface RegisterTransactionRowLike {
  referenceType: string;
  referenceId: number;
  transactionNumber?: string;
  status?: string;
  uncategorizedTransactionId?: number | null;
  isReconciled?: boolean;
}

const CASHFLOW_REFERENCE_TYPES = new Set([
  'CashflowTransaction',
  'OwnerDrawing',
  'OwnerContribution',
  'TransferFromAccount',
  'TransferToAccount',
  'OtherIncome',
  'OtherExpense',
]);

/**
 * Maps a register row to its inline Edit route and Delete alert, along with
 * the CASL permission required for each action.
 */
export function getRegisterTransactionActions(
  row: RegisterTransactionRowLike,
): RegisterTransactionActions {
  const { referenceType, referenceId, transactionNumber } = row;

  if (
    !referenceId ||
    row.isReconciled ||
    row.status === 'matched' ||
    row.status === 'categorized'
  ) {
    return {};
  }

  switch (referenceType) {
    case 'Expense':
      return {
        editPath: `/expenses/${referenceId}/edit`,
        editPermission: {
          action: ExpenseAction.Edit,
          subject: AbilitySubject.Expense,
        },
        deleteAlert: {
          name: 'expense-delete',
          payload: { expenseId: referenceId },
        },
        deletePermission: {
          action: ExpenseAction.Delete,
          subject: AbilitySubject.Expense,
        },
      };

    case 'Journal':
    case 'ManualJournal':
      return {
        editPath: `/manual-journals/${referenceId}/edit`,
        editPermission: {
          action: ManualJournalAction.Edit,
          subject: AbilitySubject.ManualJournal,
        },
        deleteAlert: {
          name: 'journal-delete',
          payload: {
            manualJournalId: referenceId,
            journalNumber: transactionNumber ?? '',
          },
        },
        deletePermission: {
          action: ManualJournalAction.Delete,
          subject: AbilitySubject.ManualJournal,
        },
      };

    case 'Bill':
      return {
        editPath: `/bills/${referenceId}/edit`,
        editPermission: {
          action: BillAction.Edit,
          subject: AbilitySubject.Bill,
        },
        deleteAlert: {
          name: 'bill-delete',
          payload: { billId: referenceId },
        },
        deletePermission: {
          action: BillAction.Delete,
          subject: AbilitySubject.Bill,
        },
      };

    case 'PaymentReceive':
    case 'PaymentReceived':
      return {
        editPath: `/payments-received/${referenceId}/edit`,
        editPermission: {
          action: PaymentReceiveAction.Edit,
          subject: AbilitySubject.PaymentReceive,
        },
        deleteAlert: {
          name: 'payment-received-delete',
          payload: { paymentReceiveId: referenceId },
        },
        deletePermission: {
          action: PaymentReceiveAction.Delete,
          subject: AbilitySubject.PaymentReceive,
        },
      };

    case 'BillPayment':
      return {
        editPath: `/payments-made/${referenceId}/edit`,
        editPermission: {
          action: PaymentMadeAction.Edit,
          subject: AbilitySubject.PaymentMade,
        },
        deleteAlert: {
          name: 'payment-made-delete',
          payload: { paymentMadeId: referenceId },
        },
        deletePermission: {
          action: PaymentMadeAction.Delete,
          subject: AbilitySubject.PaymentMade,
        },
      };

    case 'SaleInvoice':
      return {
        editPath: `/invoices/${referenceId}/edit`,
        editPermission: {
          action: SaleInvoiceAction.Edit,
          subject: AbilitySubject.Invoice,
        },
        deleteAlert: {
          name: 'invoice-delete',
          payload: { invoiceId: referenceId },
        },
        deletePermission: {
          action: SaleInvoiceAction.Delete,
          subject: AbilitySubject.Invoice,
        },
      };

    case 'SaleReceipt':
      return {
        editPath: `/receipts/${referenceId}/edit`,
        editPermission: {
          action: SaleReceiptAction.Edit,
          subject: AbilitySubject.Receipt,
        },
        deleteAlert: {
          name: 'receipt-delete',
          payload: { receiptId: referenceId },
        },
        deletePermission: {
          action: SaleReceiptAction.Delete,
          subject: AbilitySubject.Receipt,
        },
      };

    case 'CreditNote':
      return {
        editPath: `/credit-notes/${referenceId}/edit`,
        editPermission: {
          action: CreditNoteAction.Edit,
          subject: AbilitySubject.CreditNote,
        },
        deleteAlert: {
          name: 'credit-note-delete',
          payload: { creditNoteId: referenceId },
        },
        deletePermission: {
          action: CreditNoteAction.Delete,
          subject: AbilitySubject.CreditNote,
        },
      };

    case 'VendorCredit':
      return {
        editPath: `/vendor-credits/${referenceId}/edit`,
        editPermission: {
          action: VendorCreditAction.Edit,
          subject: AbilitySubject.VendorCredit,
        },
        deleteAlert: {
          name: 'vendor-credit-delete',
          payload: { vendorCreditId: referenceId },
        },
        deletePermission: {
          action: VendorCreditAction.Delete,
          subject: AbilitySubject.VendorCredit,
        },
      };

    default:
      if (
        CASHFLOW_REFERENCE_TYPES.has(referenceType) &&
        row.status === 'manual' &&
        row.uncategorizedTransactionId == null &&
        !row.isReconciled
      ) {
        return {
          deleteAlert: {
            name: 'account-transaction-delete',
            payload: { referenceId },
          },
          deletePermission: {
            action: CashflowAction.Delete,
            subject: AbilitySubject.Cashflow,
          },
        };
      }
      return {};
  }
}

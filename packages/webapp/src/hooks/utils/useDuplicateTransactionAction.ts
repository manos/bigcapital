import { Intent } from '@blueprintjs/core';
import { useRef } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { AppToaster } from '@/components';
import {
  useDuplicateBill,
  useDuplicateCreditNote,
  useDuplicateEstimate,
  useDuplicateExpense,
  useDuplicateInvoice,
  useDuplicateJournal,
  useDuplicateReceipt,
} from '@/hooks/query';

type ApiErrorWithData = Error & {
  data?: {
    message?: string;
    errors?: Array<{ message?: string; type?: string }>;
  };
};

interface DuplicateActionConfig {
  mutateAsync: (id: number) => Promise<{ id: number }>;
  isPending: boolean;
  successMessageId: string;
  getEditPath: (newId: number) => string;
}

/**
 * Wraps a transaction duplicate mutation with toast notifications, optional
 * pre-navigation cleanup (such as closing a detail drawer), and navigation to
 * the newly created draft's edit page.
 */
export function useDuplicateTransactionAction({
  mutateAsync,
  isPending,
  successMessageId,
  getEditPath,
}: DuplicateActionConfig) {
  const history = useHistory();
  const inFlightRef = useRef(false);

  const duplicateTransaction = (id: number, onDuplicated?: () => void) => {
    if (isPending || inFlightRef.current) {
      return Promise.resolve();
    }
    inFlightRef.current = true;
    return mutateAsync(id)
      .then(({ id: newId }) => {
        AppToaster.show({
          message: intl.get(successMessageId),
          intent: Intent.SUCCESS,
        });
        onDuplicated?.();
        history.push(getEditPath(newId));
      })
      .catch((error: ApiErrorWithData) => {
        const message =
          error?.data?.errors?.[0]?.message ||
          error?.data?.errors?.[0]?.type ||
          error?.data?.message ||
          intl.get('something_went_wrong');
        AppToaster.show({
          message,
          intent: Intent.DANGER,
        });
      })
      .finally(() => {
        inFlightRef.current = false;
      });
  };

  return { duplicateTransaction, isDuplicating: isPending };
}

export function useDuplicateInvoiceAction() {
  const { mutateAsync, isPending } = useDuplicateInvoice();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_invoice_has_been_duplicated_successfully',
      getEditPath: (newId) => `/invoices/${newId}/edit`,
    },
  );
  return { duplicateInvoice: duplicateTransaction, isDuplicating };
}

export function useDuplicateEstimateAction() {
  const { mutateAsync, isPending } = useDuplicateEstimate();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_estimate_has_been_duplicated_successfully',
      getEditPath: (newId) => `/estimates/${newId}/edit`,
    },
  );
  return { duplicateEstimate: duplicateTransaction, isDuplicating };
}

export function useDuplicateReceiptAction() {
  const { mutateAsync, isPending } = useDuplicateReceipt();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_receipt_has_been_duplicated_successfully',
      getEditPath: (newId) => `/receipts/${newId}/edit`,
    },
  );
  return { duplicateReceipt: duplicateTransaction, isDuplicating };
}

export function useDuplicateBillAction() {
  const { mutateAsync, isPending } = useDuplicateBill();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_bill_has_been_duplicated_successfully',
      getEditPath: (newId) => `/bills/${newId}/edit`,
    },
  );
  return { duplicateBill: duplicateTransaction, isDuplicating };
}

export function useDuplicateCreditNoteAction() {
  const { mutateAsync, isPending } = useDuplicateCreditNote();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_credit_note_has_been_duplicated_successfully',
      getEditPath: (newId) => `/credit-notes/${newId}/edit`,
    },
  );
  return { duplicateCreditNote: duplicateTransaction, isDuplicating };
}

export function useDuplicateExpenseAction() {
  const { mutateAsync, isPending } = useDuplicateExpense();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_expense_has_been_duplicated_successfully',
      getEditPath: (newId) => `/expenses/${newId}/edit`,
    },
  );
  return { duplicateExpense: duplicateTransaction, isDuplicating };
}

export function useDuplicateJournalAction() {
  const { mutateAsync, isPending } = useDuplicateJournal();
  const { duplicateTransaction, isDuplicating } = useDuplicateTransactionAction(
    {
      mutateAsync,
      isPending,
      successMessageId: 'the_journal_has_been_duplicated_successfully',
      getEditPath: (newId) => `/manual-journals/${newId}/edit`,
    },
  );
  return { duplicateJournal: duplicateTransaction, isDuplicating };
}

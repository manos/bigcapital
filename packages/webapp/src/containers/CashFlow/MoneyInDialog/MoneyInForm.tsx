import { Intent } from '@blueprintjs/core';
import { Formik, FormikHelpers } from 'formik';
import * as FF from 'fp-ts/function';
import moment from 'moment';
import React from 'react';
import intl from 'react-intl-universal';
import '@/style/pages/CashFlow/CashflowTransactionForm.scss';
import { isSplitRowBlank } from '../SplitEntriesSection';
import { showBankTransactionError } from '../transactionActions';
import { useMoneyInDailogContext } from './MoneyInDialogProvider';
import { CreateMoneyInFormSchema } from './MoneyInForm.schema';
import { MoneyInFormContent } from './MoneyInFormContent';
import type { MoneyInFormValues } from './types';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import type { CreateCashflowTransactionBody } from '@bigcapital/sdk-ts';
import { AppToaster } from '@/components';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { useCurrentOrganizationBaseCurrency } from '@/hooks/query';
import { transactionNumber } from '@/utils';

interface MoneyInFormInnerProps
  extends Pick<WithDialogActionsProps, 'closeDialog'> {}

const defaultInitialValues: MoneyInFormValues = {
  date: moment(new Date()).format('YYYY-MM-DD'),
  amount: '',
  transactionNumber: '',
  transactionType: '',
  referenceNo: '',
  cashflowAccountId: '',
  creditAccountId: '',
  currencyCode: '',
  description: '',
  branchId: '',
  publish: '',
  exchangeRate: 1,
  isSplit: false,
  entries: [],
};

const toNumber = (v: string | number | undefined): number | undefined =>
  v == null || v === ''
    ? undefined
    : typeof v === 'number'
      ? v
      : Number(v) || undefined;

type CreateSplitCashflowTransactionBody = CreateCashflowTransactionBody & {
  entries?: Array<{
    creditAccountId: number;
    amount: number;
    description?: string;
  }>;
};

const transformToRequestBody = (
  values: MoneyInFormValues,
): CreateSplitCashflowTransactionBody => {
  const entries = values.isSplit
    ? (values.entries ?? [])
        .filter((entry) => !isSplitRowBlank(entry))
        .map((entry) => ({
          creditAccountId: toNumber(entry.creditAccountId) ?? 0,
          amount: toNumber(entry.amount) ?? 0,
          ...(entry.description ? { description: entry.description } : {}),
        }))
    : undefined;

  return {
    date: values.date,
    amount: toNumber(values.amount) ?? 0,
    transactionType: values.transactionType,
    referenceNo: values.referenceNo,
    description: values.description,
    exchangeRate: toNumber(values.exchangeRate) ?? 1,
    creditAccountId: values.isSplit
      ? (entries?.[0]?.creditAccountId ?? 0)
      : (toNumber(values.creditAccountId) ?? 0),
    cashflowAccountId: toNumber(values.cashflowAccountId) ?? 0,
    branchId: toNumber(values.branchId),
    publish: true,
    ...(entries ? { entries } : {}),
  };
};

function MoneyInFormInner({
  // #withDialogActions
  closeDialog,
}: MoneyInFormInnerProps) {
  const baseCurrency = useCurrentOrganizationBaseCurrency();

  const {
    dialogName,
    accountId,
    accountType,
    createCashflowTransactionMutate,
    cashflowSettings: cashflowSetting,
  } = useMoneyInDailogContext();

  const transactionNextNumber = cashflowSetting?.nextNumber as
    | string
    | number
    | undefined;
  const transactionNumberPrefix = cashflowSetting?.numberPrefix as
    | string
    | undefined;
  const transactionIncrementMode = cashflowSetting?.autoIncrement as
    | boolean
    | undefined;

  // transaction number.
  const transactionNo = transactionNumber(
    transactionNumberPrefix,
    transactionNextNumber,
  );
  // Initial form values.
  const initialValues: MoneyInFormValues = {
    ...defaultInitialValues,
    currencyCode: baseCurrency ?? '',
    transactionType: accountType ?? '',
    ...(transactionIncrementMode && {
      transactionNumber: transactionNo,
    }),
    cashflowAccountId: accountId ?? '',
  };

  // Handles the form submit.
  const handleFormSubmit = (
    values: MoneyInFormValues,
    { setSubmitting }: FormikHelpers<MoneyInFormValues>,
  ) => {
    const form = transformToRequestBody(values);
    setSubmitting(true);
    createCashflowTransactionMutate(form)
      .then(() => {
        if (dialogName) closeDialog(dialogName);

        AppToaster.show({
          message: intl.get('cash_flow_transaction_success_message'),
          intent: Intent.SUCCESS,
        });
      })
      .catch(showBankTransactionError)
      .finally(() => {
        setSubmitting(false);
      });
  };

  return (
    <Formik
      validationSchema={CreateMoneyInFormSchema}
      initialValues={initialValues}
      onSubmit={handleFormSubmit}
    >
      <MoneyInFormContent />
    </Formik>
  );
}

export const MoneyInForm = FF.pipe(MoneyInFormInner, withDialogActions);

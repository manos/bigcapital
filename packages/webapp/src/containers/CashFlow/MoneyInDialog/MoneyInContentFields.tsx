import { useFormikContext } from 'formik';
import React, { useEffect, useMemo, useRef } from 'react';
import { MoneyInFieldsProvider } from './MoneyInFieldsProvider';
import { OtherIncomeFormFields } from './OtherIncome/OtherIncomeFormFields';
import { OwnerContributionFormFields } from './OwnerContribution/OwnerContributionFormFields';
import { TransferFromAccountFormFields } from './TransferFromAccount/TransferFromAccountFormFields';
import type { MoneyInFormValues } from './types';

/**
 * Money-in dialog content.
 * Switches between fields based on the given transaction type.
 */
export function MoneyInContentFields() {
  const { values, setFieldValue } = useFormikContext<MoneyInFormValues>();
  const prevTransactionTypeRef = useRef(values.transactionType);

  useEffect(() => {
    if (prevTransactionTypeRef.current !== values.transactionType) {
      prevTransactionTypeRef.current = values.transactionType;
      setFieldValue('creditAccountId', '');
      setFieldValue('isSplit', false);
      setFieldValue('entries', []);
    }
  }, [values.transactionType, setFieldValue]);

  const transactionFields = useMemo(() => {
    switch (values.transactionType) {
      case 'owner_contribution':
        return <OwnerContributionFormFields />;

      case 'other_income':
        return <OtherIncomeFormFields />;

      case 'transfer_from_account':
        return <TransferFromAccountFormFields />;
      default:
        break;
    }
  }, [values.transactionType]);

  // Cannot continue if transaction type or account is not selected.
  if (!values.transactionType || !values.cashflowAccountId) return null;

  return <MoneyInFieldsProvider>{transactionFields}</MoneyInFieldsProvider>;
}

import { FastField } from 'formik';
import React from 'react';
import { useEstimateFormContext } from './EstimateFormProvider';
import { entriesFieldShouldUpdate } from './utils';
import type { EstimateFormValues } from './utils';
import type { FieldProps } from 'formik';
import { ItemsEntriesTable } from '@/containers/Entries/ItemsEntriesTable';
import { ITEM_TYPE } from '@/containers/Entries/utils';
import { TaxType } from '@/interfaces/TaxRates';

/**
 * Estimate form items entries editor.
 */
export function EstimateFormItemsEntriesField() {
  const { items, taxRates } = useEstimateFormContext();

  return (
    <FastField
      name={'entries'}
      items={items}
      taxRates={taxRates}
      shouldUpdate={entriesFieldShouldUpdate}
    >
      {({
        form: { values, setFieldValue },
        field: { value },
        meta: { error },
      }: FieldProps<any[], EstimateFormValues>) => (
        <ItemsEntriesTable
          value={value}
          onChange={(entries) => {
            setFieldValue('entries', entries);
          }}
          items={items}
          taxRates={taxRates}
          itemType={ITEM_TYPE.SELLABLE}
          errors={error}
          linesNumber={4}
          currencyCode={values.currencyCode}
          isInclusiveTax={values.inclusiveExclusiveTax === TaxType.Inclusive}
          accountField={'sellAccountId'}
        />
      )}
    </FastField>
  );
}

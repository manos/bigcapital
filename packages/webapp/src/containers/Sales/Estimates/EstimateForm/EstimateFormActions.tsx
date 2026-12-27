import { useFormikContext } from 'formik';
import React from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { getInclusiveButtonOptions } from './constants';
import { composeEntriesOnEditInclusiveTax } from './utils';
import type { EstimateFormValues } from './utils';
import { FFormGroup, FSelect } from '@/components';
import { Features } from '@/constants';
import { EntriesActionsBar } from '@/containers/Entries/EntriesActionBar';
import { useFeatureCan } from '@/hooks/state';
import { TaxType } from '@/interfaces/TaxRates';

/**
 * Estimate form actions.
 */
export function EstimateFormActions() {
  const { featureCan } = useFeatureCan();

  if (!featureCan(Features.SalesTax)) {
    return null;
  }
  return (
    <EntriesActionsBar>
      <EstimateExclusiveInclusiveSelect />
    </EntriesActionsBar>
  );
}

/**
 * Estimate exclusive/inclusive select.
 */
export function EstimateExclusiveInclusiveSelect(
  props: React.ComponentProps<typeof FSelect>,
) {
  const { values, setFieldValue } = useFormikContext<EstimateFormValues>();

  const handleItemSelect = (item: { key: TaxType }) => {
    const newEntries = composeEntriesOnEditInclusiveTax(
      item.key,
      values.entries,
    );
    setFieldValue('inclusiveExclusiveTax', item.key);
    setFieldValue('entries', newEntries);
  };

  return (
    <InclusiveFormGroup
      name={'inclusiveExclusiveTax'}
      label={intl.get('estimate_form.field.amounts_are')}
      inline={true}
    >
      <FSelect
        name={'inclusiveExclusiveTax'}
        items={getInclusiveButtonOptions()}
        textAccessor={'label'}
        labelAccessor={() => ''}
        valueAccessor={'key'}
        popoverProps={{ minimal: true, usePortal: true, inline: false }}
        buttonProps={{ small: true }}
        onItemSelect={handleItemSelect}
        filterable={false}
        {...props}
      />
    </InclusiveFormGroup>
  );
}

const InclusiveFormGroup = styled(FFormGroup)`
  margin-left: auto;
`;

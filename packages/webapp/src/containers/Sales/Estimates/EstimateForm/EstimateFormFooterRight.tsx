import { useFormikContext } from 'formik';
import styled from 'styled-components';
import { AdjustmentTotalLine } from '../../Invoices/InvoiceForm/AdjustmentTotalLine';
import { DiscountTotalLine } from '../../Invoices/InvoiceForm/DiscountTotalLine';
import {
  useEstimateAdjustmentFormatted,
  useEstimateAggregatedTaxRates,
  useEstimateDiscountFormatted,
  useEstimateSubtotalFormatted,
  useEstimateTotalFormatted,
} from './utils';
import type { EstimateFormValues } from './utils';
import {
  T,
  TotalLines,
  TotalLine,
  TotalLineBorderStyle,
  TotalLineTextStyle,
} from '@/components';
import { Features } from '@/constants';
import { NS } from '@/constants/classes';
import { useFeatureCan } from '@/hooks/state';
import { TaxType } from '@/interfaces/TaxRates';

export function EstimateFormFooterRight() {
  const {
    values: { inclusiveExclusiveTax, currencyCode },
  } = useFormikContext<EstimateFormValues>();

  const { featureCan } = useFeatureCan();
  const isSalesTaxFeatureCan = featureCan(Features.SalesTax);

  const taxEntries = useEstimateAggregatedTaxRates();
  const subtotalFormatted = useEstimateSubtotalFormatted();
  const totalFormatted = useEstimateTotalFormatted();
  const discountAmountFormatted = useEstimateDiscountFormatted();
  const adjustmentAmountFormatted = useEstimateAdjustmentFormatted();

  return (
    <EstimateTotalLines labelColWidth={'180px'} amountColWidth={'180px'}>
      <TotalLine
        title={
          isSalesTaxFeatureCan &&
          inclusiveExclusiveTax === TaxType.Inclusive ? (
            <T id={'estimate_form.label.subtotal_tax_inclusive'} />
          ) : (
            <T id={'estimate_form.label.subtotal'} />
          )
        }
        value={subtotalFormatted}
      />
      <DiscountTotalLine
        currencyCode={currencyCode}
        discountAmount={discountAmountFormatted}
      />
      <AdjustmentTotalLine adjustmentAmount={adjustmentAmountFormatted} />

      {isSalesTaxFeatureCan &&
        taxEntries.map((tax, index) => (
          <TotalLine
            key={index}
            title={tax.label}
            value={tax.taxAmountFormatted}
            borderStyle={TotalLineBorderStyle.None}
          />
        ))}
      <TotalLine
        title={
          currencyCode ? (
            <T id={'total_currency'} values={{ currency: currencyCode }} />
          ) : (
            <T id={'estimate_form.label.total'} />
          )
        }
        value={totalFormatted}
        borderStyle={TotalLineBorderStyle.SingleDark}
        textStyle={TotalLineTextStyle.Bold}
      />
    </EstimateTotalLines>
  );
}

const EstimateTotalLines = styled(TotalLines)`
  --x-color-text: #555;

  .${NS}-dark & {
    --x-color-text: var(--color-light-gray4);
  }
  width: 100%;
  color: var(--x-color-text);
`;

import intl from 'react-intl-universal';
import { TaxType } from '@/interfaces/TaxRates';

export const getInclusiveButtonOptions = () => [
  {
    key: TaxType.Inclusive,
    label: intl.get('estimate_form.label.inclusive_of_tax'),
  },
  {
    key: TaxType.Exclusive,
    label: intl.get('estimate_form.label.exclusive_of_tax'),
  },
];

import { useEstimateDetailDrawerContext } from './EstimateDetailDrawerProvider';
import { useEstimateReadonlyEntriesColumns } from './utils';
import { CommercialDocEntriesTable } from '@/components';
import { TableStyle } from '@/constants';

/**
 * Estimate detail table.
 */
export function EstimateDetailTable() {
  const { estimate } = useEstimateDetailDrawerContext();
  const entries = estimate?.entries || [];

  // Estimate entries table columns.
  const columns = useEstimateReadonlyEntriesColumns();
  const initialHiddenColumns = [
    ...(entries?.some((e) => e.discountFormatted) ? [] : ['discount']),
    ...(entries?.some((e: any) => e.taxRate || e.taxRateId) ? [] : ['taxRate']),
  ];

  return (
    <CommercialDocEntriesTable
      columns={columns}
      data={entries}
      initialHiddenColumns={initialHiddenColumns}
      styleName={TableStyle.Constrant}
    />
  );
}

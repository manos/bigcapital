import {
  computeDuplicateDates,
  pickDefined,
  transformItemEntriesForDuplicate,
} from '@/utils/duplicate-transaction';
import { CreateSaleInvoiceDto } from '../dtos/SaleInvoice.dto';

const DUPLICATED_INVOICE_FIELDS = [
  'referenceNo',
  'invoiceMessage',
  'termsConditions',
  'discount',
  'discountType',
  'adjustment',
  'exchangeRate',
  'branchId',
  'warehouseId',
  'projectId',
  'pdfTemplateId',
] as const;

export const transformSaleInvoiceToDuplicateDTO = (
  saleInvoice: Record<string, any>,
  overrides: { invoiceNo?: string },
): CreateSaleInvoiceDto => {
  const { date: invoiceDate, dueDate } = computeDuplicateDates(
    saleInvoice.invoiceDate,
    saleInvoice.dueDate,
  );
  const entries = transformItemEntriesForDuplicate(saleInvoice.entries);
  const paymentMethods = (saleInvoice.paymentMethods ?? []).map(
    (paymentMethod: Record<string, any>) => ({
      paymentIntegrationId: paymentMethod.paymentIntegrationId,
      enable: Boolean(paymentMethod.enable),
    }),
  );

  return {
    ...pickDefined(saleInvoice, DUPLICATED_INVOICE_FIELDS),
    customerId: saleInvoice.customerId,
    invoiceDate,
    dueDate,
    ...(overrides.invoiceNo ? { invoiceNo: overrides.invoiceNo } : {}),
    isInclusiveTax: Boolean(saleInvoice.isInclusiveTax),
    delivered: false,
    entries,
    ...(paymentMethods.length > 0 ? { paymentMethods } : {}),
  } as CreateSaleInvoiceDto;
};

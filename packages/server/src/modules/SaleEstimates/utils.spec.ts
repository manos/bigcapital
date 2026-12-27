import { transformEstimateToPdfTemplate } from './utils';

// The fields of a transformed estimate that the PDF template reads, for one line of
// 1 x 25.00 with a 25% discount, as in issue #1735.
const transformedEstimate = (overrides = {}) => ({
  formattedExpirationDate: '2026 Dec 23',
  estimateNumber: 'EST-00001',
  formattedEstimateDate: '2026 Nov 23',
  entries: [
    {
      item: { name: 'Item A' },
      description: '',
      rateFormatted: '$25.00',
      quantityFormatted: '1',
      totalFormatted: '$25.00',
    },
  ],
  formattedAmount: '$25.00',
  formattedSubtotal: '25.00',
  discountAmountFormatted: '$6.25',
  discountPercentageFormatted: '25%',
  adjustmentFormatted: '',
  totalFormatted: '$18.75',
  note: '',
  termsConditions: '',
  customer: { displayName: 'Customer A' },
  ...overrides,
});

describe('transformEstimateToPdfTemplate', () => {
  it('prints the total after the discount, not the subtotal', () => {
    const attributes = transformEstimateToPdfTemplate(transformedEstimate());

    expect(attributes.subtotal).toEqual('25.00');
    expect(attributes.total).toEqual('$18.75');
    expect(attributes.showLineTax).toBe(false);
    expect(attributes.taxes).toEqual([]);
    expect(attributes.subtotalLabel).toBeUndefined();
  });

  it('passes the discount amount with its percentage in the label', () => {
    const attributes = transformEstimateToPdfTemplate(transformedEstimate());

    expect(attributes.discount).toEqual('$6.25');
    expect(attributes.discountLabel).toEqual('Discount [25%]');
  });

  it('labels a fixed amount discount without a percentage', () => {
    const attributes = transformEstimateToPdfTemplate(
      transformedEstimate({ discountPercentageFormatted: '' }),
    );

    expect(attributes.discountLabel).toEqual('Discount');
  });

  it('passes the adjustment', () => {
    const attributes = transformEstimateToPdfTemplate(
      transformedEstimate({ adjustmentFormatted: '$2.00' }),
    );

    expect(attributes.adjustment).toEqual('$2.00');
  });

  it('includes per-line tax column with clean numeric rates and summary taxes breakdown', () => {
    const attributes = transformEstimateToPdfTemplate(
      transformedEstimate({
        isInclusiveTax: false,
        entries: [
          {
            item: { name: 'Consulting' },
            description: 'Advisory',
            rateFormatted: '$100.00',
            quantityFormatted: '1',
            taxRate: '10.00',
            tax: { name: 'VAT', rate: 10 },
            totalFormatted: '$110.00',
          },
          {
            item: { name: 'Expense' },
            description: 'Non-taxable',
            rateFormatted: '$50.00',
            quantityFormatted: '1',
            taxRate: null,
            totalFormatted: '$50.00',
          },
        ],
        taxes: [
          {
            name: 'VAT',
            taxRate: '10.00',
            taxRateAmountFormatted: '$10.00',
          },
        ],
        formattedSubtotal: '150.00',
        discountAmountFormatted: '',
        totalFormatted: '$160.00',
      }),
    );

    expect(attributes.showLineTax).toBe(true);
    expect(attributes.subtotalLabel).toBeUndefined();
    expect(attributes.lines).toEqual([
      {
        item: 'Consulting',
        description: 'Advisory',
        rate: '$100.00',
        quantity: '1',
        taxRate: 'VAT (10%)',
        total: '$110.00',
      },
      {
        item: 'Expense',
        description: 'Non-taxable',
        rate: '$50.00',
        quantity: '1',
        taxRate: '-',
        total: '$50.00',
      },
    ]);
    expect(attributes.taxes).toEqual([
      {
        label: 'VAT (10%)',
        amount: '$10.00',
      },
    ]);
    expect(attributes.subtotal).toEqual('150.00');
    expect(attributes.total).toEqual('$160.00');
  });

  it('labels subtotal as Subtotal (Tax Inclusive) when isInclusiveTax is true', () => {
    const attributes = transformEstimateToPdfTemplate(
      transformedEstimate({
        isInclusiveTax: true,
        entries: [
          {
            item: { name: 'Consulting' },
            description: '',
            rateFormatted: '$110.00',
            quantityFormatted: '1',
            taxRate: '10.00',
            tax: { name: 'VAT', rate: 10 },
            totalFormatted: '$110.00',
          },
        ],
        taxes: [
          {
            name: 'VAT',
            taxRate: 10,
            taxRateAmountFormatted: '$10.00',
          },
        ],
      }),
    );

    expect(attributes.subtotalLabel).toEqual('Subtotal (Tax Inclusive)');
  });
});

import { DiscountType } from '@/common/types/Discount';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { SaleEstimate } from '../models/SaleEstimate';
import { SaleEstimateTransfromer } from './SaleEstimate.transformer';

const mockContext = {
  organization: { baseCurrency: 'USD' },
  exportAls: { isExport: false },
};

const createTransformer = () => {
  const transformer = new SaleEstimateTransfromer();
  transformer.setContext(mockContext as any);
  return transformer;
};

describe('SaleEstimateTransfromer', () => {
  it('returns exclusive tax breakdown grouped by tax rate across multiple lines', () => {
    const entries = [
      ItemEntry.fromJson({
        id: 1,
        itemId: 10,
        quantity: 2,
        rate: 100,
        discount: 0,
        taxRateId: 1,
        taxRate: 10,
        isInclusiveTax: false,
        tax: { id: 1, name: 'VAT', code: 'VAT10', rate: 10 },
      }),
      ItemEntry.fromJson({
        id: 2,
        itemId: 11,
        quantity: 1,
        rate: 200,
        discount: 10,
        discountType: DiscountType.Percentage,
        taxRateId: 2,
        taxRate: 5,
        isInclusiveTax: false,
        tax: { id: 2, name: 'GST', code: 'GST5', rate: 5 },
      }),
      ItemEntry.fromJson({
        id: 3,
        itemId: 12,
        quantity: 1,
        rate: 50,
        discount: 0,
        taxRateId: null,
        taxRate: null,
        isInclusiveTax: false,
      }),
    ];

    // Subtotal (after line discounts): 200 + 180 + 50 = 430
    // Tax: (10% of 200 = 20) + (5% of 200 = 10) = 30; Total = 460
    const estimate = Object.assign(new SaleEstimate(), {
      id: 100,
      amount: 430,
      discount: 0,
      discountType: DiscountType.Amount,
      adjustment: 0,
      isInclusiveTax: false,
      taxAmountWithheld: 30,
      currencyCode: 'USD',
      exchangeRate: 1,
      estimateDate: '2026-01-01',
      expirationDate: '2026-02-01',
      entries,
      taxes: [
        {
          id: 11,
          taxRateId: 1,
          rate: 10,
          taxRate: { id: 1, name: 'VAT', code: 'VAT10', rate: 10 },
        },
        {
          id: 12,
          taxRateId: 2,
          rate: 5,
          taxRate: { id: 2, name: 'GST', code: 'GST5', rate: 5 },
        },
      ],
      attachments: [],
    });

    const result = createTransformer().work(estimate);

    expect(result.isInclusiveTax).toBe(false);
    expect(result.taxAmountWithheld).toBe(30);
    expect(result.subtotal).toBe(430);
    expect(result.total).toBe(460);
    expect(result.totalFormatted).toBe('$460.00');
    expect(result.taxAmountWithheldFormatted).toBe('30.00');

    expect(result.taxes).toHaveLength(2);
    expect(result.taxes[0]).toMatchObject({
      name: 'VAT',
      taxRateCode: 'VAT10',
      taxRate: 10,
      taxRateId: 1,
      taxRateAmount: 20,
      taxRateAmountFormatted: '20.00',
    });
    expect(result.taxes[1]).toMatchObject({
      name: 'GST',
      taxRateCode: 'GST5',
      taxRate: 5,
      taxRateId: 2,
      taxRateAmount: 10,
      taxRateAmountFormatted: '10.00',
    });

    expect(result.entries[0].taxRateId).toBe(1);
    expect(result.entries[0].taxRate).toBe(10);
    expect(result.entries[0].taxAmount).toBe(20);
    expect(result.entries[1].taxAmount).toBe(10);
    expect(result.entries[2].taxAmount).toBe(0);
  });

  it('computes inclusive tax breakdown and subtotalExludingTax without double-counting tax', () => {
    const entries = [
      ItemEntry.fromJson({
        id: 1,
        itemId: 10,
        quantity: 1,
        rate: 110,
        discount: 0,
        taxRateId: 1,
        taxRate: 10,
        isInclusiveTax: true,
        tax: { id: 1, name: 'VAT', code: 'VAT10', rate: 10 },
      }),
    ];

    const estimate = Object.assign(new SaleEstimate(), {
      id: 101,
      amount: 110,
      discount: 0,
      discountType: DiscountType.Amount,
      adjustment: 0,
      isInclusiveTax: true,
      taxAmountWithheld: 10,
      currencyCode: 'USD',
      exchangeRate: 1,
      estimateDate: '2026-01-01',
      expirationDate: '2026-02-01',
      entries,
      taxes: [
        {
          id: 21,
          taxRateId: 1,
          rate: 10,
          taxRate: { id: 1, name: 'VAT', code: 'VAT10', rate: 10 },
        },
      ],
      attachments: [],
    });

    const result = createTransformer().work(estimate);

    expect(result.isInclusiveTax).toBe(true);
    expect(result.subtotal).toBe(110);
    expect(result.subtotalExludingTax).toBe(100);
    expect(result.subtotalExludingTaxFormatted).toBe('100.00');
    expect(result.taxAmountWithheld).toBe(10);
    expect(result.total).toBe(110);
    expect(result.totalFormatted).toBe('$110.00');
    expect(result.taxes[0].taxRateAmount).toBeCloseTo(10, 5);
  });

  it('formats base-currency local amounts with organization baseCurrency for foreign estimates', () => {
    const estimate = Object.assign(new SaleEstimate(), {
      id: 103,
      amount: 100,
      discount: 0,
      discountType: DiscountType.Amount,
      adjustment: 0,
      isInclusiveTax: false,
      taxAmountWithheld: 10,
      currencyCode: 'EUR',
      exchangeRate: 1.5,
      entries: [],
      taxes: [],
      attachments: [],
    });

    const result = createTransformer().work(estimate);

    expect(result.subtotalLocal).toBe(150);
    expect(result.subtotalLocalFormatted).toBe('150.00');
    expect(result.taxAmountWithheldLocal).toBe(15);
    expect(result.taxAmountWithheldLocalFormatted).toBe('15.00');
    expect(result.totalLocal).toBe(165);
    expect(result.totalLocalFormatted).toBe('$165.00');
  });

  it('synthesizes grouped taxes breakdown from entries when taxes relation is empty', () => {
    const entries = [
      ItemEntry.fromJson({
        id: 1,
        itemId: 10,
        quantity: 1,
        rate: 100,
        taxRateId: 1,
        taxRate: 10,
        isInclusiveTax: false,
        tax: { id: 1, name: 'VAT', code: 'VAT10', rate: 10 },
      }),
      ItemEntry.fromJson({
        id: 2,
        itemId: 11,
        quantity: 1,
        rate: 200,
        taxRateId: 1,
        taxRate: 10,
        isInclusiveTax: false,
        tax: { id: 1, name: 'VAT', code: 'VAT10', rate: 10 },
      }),
    ];

    const estimate = Object.assign(new SaleEstimate(), {
      id: 102,
      amount: 300,
      discount: 0,
      discountType: DiscountType.Amount,
      adjustment: 0,
      isInclusiveTax: false,
      taxAmountWithheld: 30,
      currencyCode: 'USD',
      exchangeRate: 1,
      entries,
      taxes: [],
      attachments: [],
    });

    const result = createTransformer().work(estimate);

    expect(result.taxes).toHaveLength(1);
    expect(result.taxes[0]).toMatchObject({
      name: 'VAT',
      taxRateId: 1,
      taxRate: 10,
      taxRateAmount: 30,
    });
  });
});

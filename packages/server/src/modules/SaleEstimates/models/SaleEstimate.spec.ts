import { DiscountType } from '@/common/types/Discount';
import { SaleEstimate } from './SaleEstimate';

const buildEstimate = (attrs: Partial<SaleEstimate> = {}): SaleEstimate => {
  return Object.assign(new SaleEstimate(), {
    amount: 1000,
    discount: 0,
    discountType: DiscountType.Amount,
    adjustment: 0,
    isInclusiveTax: false,
    taxAmountWithheld: 0,
    exchangeRate: 1,
    ...attrs,
  });
};

describe('SaleEstimate amounts and taxes', () => {
  it('equals subtotal when no discount, adjustment or tax is applied', () => {
    const estimate = buildEstimate();
    expect(estimate.subtotal).toBe(1000);
    expect(estimate.total).toBe(1000);
  });

  it('adds exclusive tax on top of subtotal', () => {
    const estimate = buildEstimate({
      isInclusiveTax: false,
      taxAmountWithheld: 150,
    });
    expect(estimate.subtotalExludingTax).toBe(1000);
    expect(estimate.total).toBe(1150);
  });

  it('does not add inclusive tax again to total and computes subtotalExludingTax', () => {
    const estimate = buildEstimate({
      amount: 1100,
      isInclusiveTax: true,
      taxAmountWithheld: 100,
    });
    expect(estimate.subtotal).toBe(1100);
    expect(estimate.subtotalExludingTax).toBe(1000);
    expect(estimate.total).toBe(1100);
  });

  it('combines percentage discount, positive/negative adjustment, and exclusive tax', () => {
    const estimate = buildEstimate({
      discount: 10,
      discountType: DiscountType.Percentage,
      adjustment: 25,
      isInclusiveTax: false,
      taxAmountWithheld: 90,
    });
    // 1000 - 100 + 25 + 90 = 1015
    expect(estimate.discountAmount).toBe(100);
    expect(estimate.total).toBe(1015);
  });

  it('converts total and taxAmountWithheld to local currency', () => {
    const estimate = buildEstimate({
      isInclusiveTax: false,
      taxAmountWithheld: 100,
      exchangeRate: 2,
    });
    expect(estimate.taxAmountWithheldLocal).toBe(200);
    expect(estimate.totalLocal).toBe(2200);
  });
});

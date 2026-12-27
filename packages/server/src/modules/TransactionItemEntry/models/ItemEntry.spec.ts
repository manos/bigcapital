import { DiscountType } from '@/common/types/Discount';
import { ItemEntry } from './ItemEntry';

describe('ItemEntry.calcAmount', () => {
  it('returns the gross amount when no discount is set', () => {
    expect(ItemEntry.calcAmount({ quantity: 2, rate: 1000 })).toBe(2000);
    expect(ItemEntry.calcAmount({ quantity: 2, rate: 1000, discount: 0 })).toBe(
      2000,
    );
  });

  it('applies a percentage discount', () => {
    expect(
      ItemEntry.calcAmount({
        quantity: 2,
        rate: 1000,
        discount: 10,
        discountType: DiscountType.Percentage,
      }),
    ).toBe(1800);
  });

  it('treats a missing discount type as percentage', () => {
    expect(
      ItemEntry.calcAmount({ quantity: 2, rate: 1000, discount: 10 }),
    ).toBe(1800);
  });

  it('applies an amount discount', () => {
    expect(
      ItemEntry.calcAmount({
        quantity: 2,
        rate: 1000,
        discount: 100,
        discountType: DiscountType.Amount,
      }),
    ).toBe(1900);
  });
});

describe('ItemEntry.taxAmount', () => {
  it('returns 0 when no taxRate is present', () => {
    const entry = ItemEntry.fromJson({
      quantity: 2,
      rate: 100,
      isInclusiveTax: false,
    });
    expect(entry.taxAmount).toBe(0);
  });

  it('computes exclusive tax on gross line amount (preserving Invoice/Bill GL math)', () => {
    const entry = ItemEntry.fromJson({
      quantity: 2,
      rate: 100,
      discount: 10,
      discountType: DiscountType.Percentage,
      taxRate: 15,
      isInclusiveTax: false,
    });
    expect(entry.taxAmount).toBeCloseTo(30, 5);
  });

  it('computes inclusive tax on gross line amount', () => {
    const entry = ItemEntry.fromJson({
      quantity: 1,
      rate: 110,
      taxRate: 10,
      isInclusiveTax: true,
    });
    expect(entry.taxAmount).toBeCloseTo(10, 5);
    expect(entry.subtotalExcludingTax).toBeCloseTo(100, 5);
  });
});

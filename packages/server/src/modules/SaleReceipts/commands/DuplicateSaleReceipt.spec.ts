import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateSaleReceipt } from './DuplicateSaleReceipt.service';
import { transformSaleReceiptToDuplicateDTO } from './DuplicateSaleReceipt.utils';

describe('DuplicateSaleReceipt', () => {
  const sourceReceipt = {
    id: 31,
    receiptNumber: 'REC-00010',
    customerId: 5,
    depositAccountId: 12,
    receiptDate: '2024-03-01',
    referenceNo: 'POS-9',
    receiptMessage: 'Thank you!',
    statement: 'Paid in store',
    discount: 10,
    discountType: 'amount',
    adjustment: 2,
    exchangeRate: 1,
    branchId: 1,
    warehouseId: 3,
    pdfTemplateId: 4,
    closedAt: '2024-03-01 12:00:00',
    entries: [
      {
        id: 700,
        index: 1,
        itemId: 9,
        quantity: 2,
        rate: 45,
        description: 'Widget',
        taxRateId: 1,
        sellAccountId: 4010,
      },
    ],
  };

  it('transforms a sale receipt to a draft duplicate DTO with closed=false and today date', () => {
    const dto = transformSaleReceiptToDuplicateDTO(sourceReceipt, {
      receiptNumber: 'REC-00011',
    });

    const today = moment().startOf('day').format('YYYY-MM-DD');
    expect(moment(dto.receiptDate).format('YYYY-MM-DD')).toBe(today);
    expect(dto.closed).toBe(false);
    expect(dto.receiptNumber).toBe('REC-00011');
    expect(dto.customerId).toBe(5);
    expect(dto.depositAccountId).toBe(12);
    expect(dto.receiptMessage).toBe('Thank you!');
    expect(dto.statement).toBe('Paid in store');
    expect(dto.pdfTemplateId).toBe(4);
    expect((dto as any).closedAt).toBeUndefined();
    expect(dto.entries).toEqual([
      {
        index: 1,
        itemId: 9,
        quantity: 2,
        rate: 45,
        description: 'Widget',
        taxRateId: 1,
        sellAccountId: 4010,
      },
    ]);
  });

  it('delegates creation and throws NotFoundException for missing receipt', async () => {
    const createSaleReceiptService = {
      createSaleReceipt: jest.fn(async (dto) => ({ id: 77, ...dto })),
    };
    const settings = {
      get: jest.fn(({ key }: { key: string }, fallback?: any) => {
        if (key === 'auto_increment') return true;
        if (key === 'number_prefix') return 'REC-';
        if (key === 'next_number') return '00011';
        return fallback;
      }),
      set: jest.fn(),
      save: jest.fn(),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceReceipt),
      findOne: jest.fn().mockResolvedValue(null),
    };
    const service = new DuplicateSaleReceipt(
      createSaleReceiptService as any,
      async () => settings as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateSaleReceipt(31);
    expect(created.id).toBe(77);
    expect(createSaleReceiptService.createSaleReceipt).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 5,
        depositAccountId: 12,
        closed: false,
      }),
    );

    queryBuilder.withGraphFetched.mockResolvedValueOnce(null);
    await expect(service.duplicateSaleReceipt(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});

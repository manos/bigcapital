import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateBill } from './DuplicateBill.service';
import { transformBillToDuplicateDTO } from './DuplicateBill.utils';

describe('DuplicateBill', () => {
  const sourceBill = {
    id: 41,
    billNumber: 'BILL-001',
    vendorId: 6,
    billDate: '2024-04-01',
    dueDate: '2024-04-16',
    referenceNo: 'VREF-99',
    note: 'Supplier delivery',
    discount: 20,
    discountType: 'amount',
    adjustment: 5,
    exchangeRate: 1,
    branchId: 1,
    warehouseId: 2,
    projectId: 3,
    isInclusiveTax: 1,
    openedAt: '2024-04-01 09:00:00',
    paymentAmount: 200,
    creditedAmount: 50,
    entries: [
      {
        id: 800,
        index: 1,
        itemId: 14,
        quantity: 5,
        rate: 40,
        description: 'Supplies',
        taxRateId: 1,
        costAccountId: 5010,
        landedCost: 1,
      },
    ],
  };

  it('transforms a bill to a draft duplicate DTO preserving due offset and landedCost', () => {
    const dto = transformBillToDuplicateDTO(sourceBill, {
      billNumber: 'BILL-002',
    });

    const today = moment().startOf('day');
    expect(moment(dto.billDate).format('YYYY-MM-DD')).toBe(
      today.format('YYYY-MM-DD'),
    );
    expect(moment(dto.dueDate).diff(moment(dto.billDate), 'days')).toBe(15);
    expect(dto.open).toBe(false);
    expect(dto.billNumber).toBe('BILL-002');
    expect(dto.vendorId).toBe(6);
    expect(dto.referenceNo).toBe('VREF-99');
    expect(dto.note).toBe('Supplier delivery');
    expect(dto.isInclusiveTax).toBe(true);
    expect((dto as any).openedAt).toBeUndefined();
    expect((dto as any).paymentAmount).toBeUndefined();
    expect(dto.entries).toEqual([
      {
        index: 1,
        itemId: 14,
        quantity: 5,
        rate: 40,
        description: 'Supplies',
        taxRateId: 1,
        costAccountId: 5010,
        landedCost: true,
      },
    ]);
  });

  it('increments colliding bill numbers and leaves blank optional billNumber undefined', async () => {
    const createBillService = {
      createBill: jest.fn(async (dto) => ({ id: 66, ...dto })),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceBill),
      findOne: jest.fn(async (_col: string, val: string) =>
        val === 'BILL-002' ? { id: 42 } : null,
      ),
    };
    const service = new DuplicateBill(
      createBillService as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateBill(41);
    expect(created.id).toBe(66);
    expect(createBillService.createBill).toHaveBeenCalledWith(
      expect.objectContaining({
        billNumber: 'BILL-003',
        open: false,
      }),
    );

    queryBuilder.withGraphFetched.mockResolvedValueOnce({
      ...sourceBill,
      billNumber: null,
    });
    await service.duplicateBill(41);
    expect(
      createBillService.createBill.mock.calls[1][0].billNumber,
    ).toBeUndefined();

    queryBuilder.withGraphFetched.mockResolvedValueOnce(null);
    await expect(service.duplicateBill(999)).rejects.toThrow(NotFoundException);
  });
});

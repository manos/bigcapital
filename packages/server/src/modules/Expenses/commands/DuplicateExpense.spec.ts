import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateExpense } from './DuplicateExpense.service';
import { transformExpenseToDuplicateDTO } from './DuplicateExpense.utils';

describe('DuplicateExpense', () => {
  const sourceExpense = {
    id: 61,
    paymentAccountId: 10,
    payeeId: 4,
    paymentDate: '2024-06-01',
    referenceNo: 'EXP-REF-1',
    description: 'Team travel',
    exchangeRate: 1.1,
    currencyCode: 'EUR',
    branchId: 2,
    publishedAt: '2024-06-01 11:00:00',
    allocatedCostAmount: 50,
    invoicedAmount: 20,
    categories: [
      {
        id: 2,
        index: 2,
        expenseAccountId: 602,
        amount: 40,
        description: 'Taxi',
        landedCost: 0,
        projectId: 7,
      },
      {
        id: 1,
        index: 1,
        expenseAccountId: 601,
        amount: 160,
        description: 'Flight',
        landedCost: 1,
      },
    ],
  };

  it('transforms an expense to a draft duplicate DTO sorted and re-indexed', () => {
    const dto = transformExpenseToDuplicateDTO(sourceExpense);

    const today = moment().startOf('day').format('YYYY-MM-DD');
    expect(moment(dto.paymentDate).format('YYYY-MM-DD')).toBe(today);
    expect(dto.publish).toBe(false);
    expect(dto.paymentAccountId).toBe(10);
    expect(dto.payeeId).toBe(4);
    expect(dto.referenceNo).toBe('EXP-REF-1');
    expect(dto.description).toBe('Team travel');
    expect(dto.currencyCode).toBe('EUR');
    expect(dto.exchangeRate).toBe(1.1);
    expect(dto.branchId).toBe(2);
    expect((dto as any).publishedAt).toBeUndefined();
    expect(dto.categories).toEqual([
      {
        index: 1,
        expenseAccountId: 601,
        amount: 160,
        description: 'Flight',
        landedCost: true,
      },
      {
        index: 2,
        expenseAccountId: 602,
        amount: 40,
        description: 'Taxi',
        landedCost: false,
        projectId: 7,
      },
    ]);
  });

  it('delegates creation and throws NotFoundException when expense is missing', async () => {
    const createExpenseService = {
      newExpense: jest.fn(async (dto) => ({ id: 62, ...dto })),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceExpense),
    };
    const service = new DuplicateExpense(
      createExpenseService as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateExpense(61);
    expect(created.id).toBe(62);
    expect(createExpenseService.newExpense).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentAccountId: 10,
        publish: false,
      }),
    );

    queryBuilder.withGraphFetched.mockResolvedValueOnce(null);
    await expect(service.duplicateExpense(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});

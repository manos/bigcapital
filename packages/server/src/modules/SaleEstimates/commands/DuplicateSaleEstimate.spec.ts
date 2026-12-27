import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateSaleEstimate } from './DuplicateSaleEstimate.service';
import { transformSaleEstimateToDuplicateDTO } from './DuplicateSaleEstimate.utils';

describe('DuplicateSaleEstimate', () => {
  const sourceEstimate = {
    id: 21,
    estimateNumber: 'EST-00005',
    customerId: 8,
    estimateDate: '2024-02-01',
    expirationDate: '2024-02-15',
    reference: 'RFQ-12',
    note: 'Valid for 14 days.',
    termsConditions: 'Standard terms.',
    sendToEmail: 'client@example.com',
    discount: 15,
    discountType: 'percentage',
    adjustment: 5,
    exchangeRate: 1,
    branchId: 1,
    warehouseId: 2,
    pdfTemplateId: 3,
    isInclusiveTax: true,
    deliveredAt: '2024-02-01 08:00:00',
    approvedAt: '2024-02-02 09:00:00',
    convertedToInvoiceId: 44,
    entries: [
      {
        id: 500,
        index: 1,
        itemId: 3,
        quantity: 4,
        rate: 75,
        description: 'Consulting',
        taxRateId: 2,
        sellAccountId: 4000,
      },
    ],
  };

  it('transforms a sale estimate to a draft duplicate DTO preserving expiration day offset', () => {
    const dto = transformSaleEstimateToDuplicateDTO(sourceEstimate, {
      estimateNumber: 'EST-00006',
    });

    const today = moment().startOf('day');
    expect(moment(dto.estimateDate).format('YYYY-MM-DD')).toBe(
      today.format('YYYY-MM-DD'),
    );
    expect(
      moment(dto.expirationDate).diff(moment(dto.estimateDate), 'days'),
    ).toBe(14);
    expect(dto.delivered).toBe(false);
    expect(dto.estimateNumber).toBe('EST-00006');
    expect(dto.customerId).toBe(8);
    expect(dto.reference).toBe('RFQ-12');
    expect(dto.note).toBe('Valid for 14 days.');
    expect(dto.termsConditions).toBe('Standard terms.');
    expect(dto.sendToEmail).toBe('client@example.com');
    expect(dto.pdfTemplateId).toBe(3);
    expect(dto.isInclusiveTax).toBe(true);
    expect((dto as any).deliveredAt).toBeUndefined();
    expect((dto as any).approvedAt).toBeUndefined();
    expect((dto as any).convertedToInvoiceId).toBeUndefined();
    expect(dto.entries).toEqual([
      {
        index: 1,
        itemId: 3,
        quantity: 4,
        rate: 75,
        description: 'Consulting',
        taxRateId: 2,
        sellAccountId: 4000,
      },
    ]);
  });

  it('delegates creation and throws NotFoundException for missing estimate', async () => {
    const createSaleEstimateService = {
      createEstimate: jest.fn(async (dto) => ({ id: 88, ...dto })),
    };
    const settings = {
      get: jest.fn(({ key }: { key: string }, fallback?: any) => {
        if (key === 'auto_increment') return false;
        return fallback;
      }),
      set: jest.fn(),
      save: jest.fn(),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceEstimate),
      findOne: jest.fn().mockResolvedValue(null),
    };
    const service = new DuplicateSaleEstimate(
      createSaleEstimateService as any,
      async () => settings as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateSaleEstimate(21);
    expect(created.id).toBe(88);
    expect(createSaleEstimateService.createEstimate).toHaveBeenCalledWith(
      expect.objectContaining({
        estimateNumber: 'EST-00006',
        delivered: false,
      }),
    );

    queryBuilder.withGraphFetched.mockResolvedValueOnce(null);
    await expect(service.duplicateSaleEstimate(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});

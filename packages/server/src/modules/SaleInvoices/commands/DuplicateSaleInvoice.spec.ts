import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateSaleInvoice } from './DuplicateSaleInvoice.service';
import { transformSaleInvoiceToDuplicateDTO } from './DuplicateSaleInvoice.utils';

describe('DuplicateSaleInvoice', () => {
  const sourceInvoice = {
    id: 12,
    invoiceNo: 'INV-00012',
    customerId: 3,
    invoiceDate: '2024-01-01',
    dueDate: '2024-01-31',
    referenceNo: 'PO-4',
    invoiceMessage: 'Thanks for your business.',
    termsConditions: 'Net 30',
    discount: 50,
    discountType: 'amount',
    adjustment: -10,
    exchangeRate: 1.25,
    branchId: 2,
    warehouseId: 5,
    projectId: 9,
    pdfTemplateId: 1,
    isInclusiveTax: 1,
    deliveredAt: '2024-01-01 10:00:00',
    paymentAmount: 100,
    creditedAmount: 25,
    writtenoffAmount: 10,
    attachments: [{ id: 1, key: 'file.pdf' }],
    paymentMethods: [{ paymentIntegrationId: 4, enable: 1 }],
    entries: [
      {
        id: 102,
        index: 2,
        itemId: 7,
        quantity: 1,
        rate: 25,
        description: 'Second line',
        taxRateId: null,
        costAccountId: 1050,
        batches: [{ batchId: 1, quantity: 1 }],
      },
      {
        id: 101,
        index: 1,
        itemId: 6,
        quantity: 2,
        rate: 100,
        description: 'First line',
        discount: 10,
        discountType: 'percentage',
        taxRateId: 3,
        sellAccountId: 1040,
      },
    ],
  };

  it('transforms a sale invoice to a draft duplicate DTO preserving offset and stripping payments/delivered/attachments', () => {
    const dto = transformSaleInvoiceToDuplicateDTO(sourceInvoice, {
      invoiceNo: 'INV-00015',
    });

    const today = moment().startOf('day');
    expect(moment(dto.invoiceDate).format('YYYY-MM-DD')).toBe(
      today.format('YYYY-MM-DD'),
    );
    expect(moment(dto.dueDate).diff(moment(dto.invoiceDate), 'days')).toBe(30);
    expect(dto.delivered).toBe(false);
    expect(dto.invoiceNo).toBe('INV-00015');
    expect(dto.customerId).toBe(3);
    expect(dto.referenceNo).toBe('PO-4');
    expect(dto.invoiceMessage).toBe('Thanks for your business.');
    expect(dto.termsConditions).toBe('Net 30');
    expect(dto.discount).toBe(50);
    expect(dto.discountType).toBe('amount');
    expect(dto.adjustment).toBe(-10);
    expect(dto.exchangeRate).toBe(1.25);
    expect(dto.branchId).toBe(2);
    expect(dto.warehouseId).toBe(5);
    expect(dto.projectId).toBe(9);
    expect(dto.pdfTemplateId).toBe(1);
    expect(dto.isInclusiveTax).toBe(true);
    expect(dto.paymentMethods).toEqual([
      { paymentIntegrationId: 4, enable: true },
    ]);
    expect((dto as any).paymentAmount).toBeUndefined();
    expect((dto as any).deliveredAt).toBeUndefined();
    expect(dto.attachments).toBeUndefined();

    expect(dto.entries).toEqual([
      {
        index: 1,
        itemId: 6,
        quantity: 2,
        rate: 100,
        description: 'First line',
        discount: 10,
        discountType: 'percentage',
        taxRateId: 3,
        sellAccountId: 1040,
      },
      {
        index: 2,
        itemId: 7,
        quantity: 1,
        rate: 25,
        description: 'Second line',
        costAccountId: 1050,
      },
    ]);
  });

  it('delegates creation to CreateSaleInvoice and advances colliding auto-increment numbers', async () => {
    const createSaleInvoiceService = {
      createSaleInvoice: jest.fn(async (dto) => ({ id: 99, ...dto })),
    };
    const settings = {
      get: jest.fn(({ key }: { key: string }, fallback?: any) => {
        if (key === 'auto_increment') return true;
        if (key === 'number_prefix') return 'INV-';
        if (key === 'next_number') return '00013';
        return fallback;
      }),
      set: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceInvoice),
      findOne: jest.fn(async (_col: string, val: string) =>
        val === 'INV-00013' ? { id: 50 } : null,
      ),
    };
    const service = new DuplicateSaleInvoice(
      createSaleInvoiceService as any,
      async () => settings as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateSaleInvoice(12);
    expect(created.id).toBe(99);
    expect(settings.set).toHaveBeenCalledWith(
      { group: 'sales_invoices', key: 'next_number' },
      '00014',
    );
    expect(settings.save).toHaveBeenCalledTimes(1);
    expect(createSaleInvoiceService.createSaleInvoice).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 3,
        delivered: false,
      }),
    );
    expect(
      createSaleInvoiceService.createSaleInvoice.mock.calls[0][0].invoiceNo,
    ).toBeUndefined();
  });

  it('throws NotFoundException when source invoice does not exist', async () => {
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(null),
    };
    const service = new DuplicateSaleInvoice(
      { createSaleInvoice: jest.fn() } as any,
      jest.fn() as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    await expect(service.duplicateSaleInvoice(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});

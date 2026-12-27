import * as moment from 'moment';
import { NotFoundException } from '@nestjs/common';
import { DuplicateCreditNote } from './DuplicateCreditNote.service';
import { transformCreditNoteToDuplicateDTO } from './DuplicateCreditNote.utils';

describe('DuplicateCreditNote', () => {
  const sourceCreditNote = {
    id: 51,
    creditNoteNumber: 'CN-00003',
    customerId: 4,
    creditNoteDate: '2024-05-01',
    referenceNo: 'RET-8',
    note: 'Damaged shipment',
    termsConditions: 'Apply to next invoice',
    discount: 5,
    discountType: 'percentage',
    adjustment: 0,
    exchangeRate: 1,
    branchId: 1,
    warehouseId: 2,
    pdfTemplateId: 2,
    openedAt: '2024-05-01 10:00:00',
    refundedAmount: 50,
    invoicesAmount: 20,
    entries: [
      {
        id: 900,
        index: 1,
        itemId: 11,
        quantity: 1,
        rate: 100,
        description: 'Returned unit',
        taxRateId: 1,
        sellAccountId: 4000,
      },
    ],
  };

  it('transforms a credit note to a draft duplicate DTO stripping refunds/applied amounts', () => {
    const dto = transformCreditNoteToDuplicateDTO(sourceCreditNote, {
      creditNoteNumber: 'CN-00004',
    });

    const today = moment().startOf('day').format('YYYY-MM-DD');
    expect(moment(dto.creditNoteDate).format('YYYY-MM-DD')).toBe(today);
    expect(dto.open).toBe(false);
    expect(dto.creditNoteNumber).toBe('CN-00004');
    expect(dto.customerId).toBe(4);
    expect(dto.referenceNo).toBe('RET-8');
    expect(dto.note).toBe('Damaged shipment');
    expect(dto.termsConditions).toBe('Apply to next invoice');
    expect(dto.pdfTemplateId).toBe(2);
    expect((dto as any).openedAt).toBeUndefined();
    expect((dto as any).refundedAmount).toBeUndefined();
    expect((dto as any).invoicesAmount).toBeUndefined();
    expect(dto.entries).toHaveLength(1);
  });

  it('passes resolved creditNoteNumber and throws NotFoundException when missing', async () => {
    const createCreditNoteService = {
      creditCreditNote: jest.fn(async (dto) => ({ id: 55, ...dto })),
    };
    const settings = {
      get: jest.fn(({ key }: { key: string }, fallback?: any) => {
        if (key === 'auto_increment') return true;
        if (key === 'number_prefix') return 'CN-';
        if (key === 'next_number') return '00004';
        return fallback;
      }),
      set: jest.fn(),
      save: jest.fn(),
    };
    const queryBuilder = {
      findById: jest.fn().mockReturnThis(),
      withGraphFetched: jest.fn().mockResolvedValue(sourceCreditNote),
      findOne: jest.fn().mockResolvedValue(null),
    };
    const service = new DuplicateCreditNote(
      createCreditNoteService as any,
      async () => settings as any,
      (() => ({ query: () => queryBuilder })) as any,
    );

    const created = await service.duplicateCreditNote(51);
    expect(created.id).toBe(55);
    expect(createCreditNoteService.creditCreditNote).toHaveBeenCalledWith(
      expect.objectContaining({
        creditNoteNumber: 'CN-00004',
        open: false,
      }),
    );

    queryBuilder.withGraphFetched.mockResolvedValueOnce(null);
    await expect(service.duplicateCreditNote(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});

import { BatchesSubscriber } from './BatchesSubscriber';
import { BatchesValidators } from './BatchesValidators.service';
import { BATCHES_ERRORS } from './types/Batches.types';

describe('BatchesSubscriber', () => {
  const createValidatorsWithRealChecks = () => {
    const itemQuery = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      whereIn: jest.fn().mockResolvedValue([{ id: 10 }]),
    };
    const itemModel = jest.fn(() => ({ query: () => itemQuery }));
    const batchModel = jest.fn(() => ({
      query: () => ({
        whereIn: () => ({ orderBy: () => Promise.resolve([]) }),
      }),
    }));
    return new BatchesValidators(
      batchModel as any,
      itemModel as any,
      {
        getAvailableQuantities: jest.fn(),
      } as any,
    );
  };

  it('allows draft creates with unassigned batch-tracked items and rejects non-draft creates', async () => {
    const validators = createValidatorsWithRealChecks();
    const subscriber = new BatchesSubscriber(validators);
    const entries = [{ itemId: 10, quantity: 2 }];

    // Draft creates (as produced by Duplicate* services) succeed without batch allocations.
    await expect(
      subscriber.onSaleInvoiceCreating({
        tenantId: 1,
        saleInvoiceDTO: { delivered: false, entries } as any,
        trx: {} as any,
      }),
    ).resolves.toBeUndefined();

    await expect(
      subscriber.onBillCreating({
        billDTO: { open: false, entries } as any,
        trx: {} as any,
      }),
    ).resolves.toBeUndefined();

    await expect(
      subscriber.onSaleReceiptCreating({
        saleReceiptDTO: { closed: false, entries } as any,
        trx: {} as any,
      }),
    ).resolves.toBeUndefined();

    await expect(
      subscriber.onCreditNoteCreating({
        creditNoteDTO: { open: false, entries } as any,
        trx: {} as any,
      }),
    ).resolves.toBeUndefined();

    // Non-draft creates still enforce BATCH_ALLOCATIONS_REQUIRED.
    await expect(
      subscriber.onSaleInvoiceCreating({
        tenantId: 1,
        saleInvoiceDTO: { delivered: true, entries } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });

    await expect(
      subscriber.onBillCreating({
        billDTO: { open: true, entries } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });

    await expect(
      subscriber.onSaleReceiptCreating({
        saleReceiptDTO: { closed: true, entries } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });

    await expect(
      subscriber.onCreditNoteCreating({
        creditNoteDTO: { open: true, entries } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });
  });

  it('still requires batch allocations on deliver, open, and close transitions', async () => {
    const validators = createValidatorsWithRealChecks();
    const subscriber = new BatchesSubscriber(validators);
    const entries = [{ itemId: 10, quantity: 1 }];

    await expect(
      subscriber.onSaleInvoiceDelivering({
        oldSaleInvoice: { entries, warehouseId: 1 } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });

    await expect(
      subscriber.onBillOpening({
        oldBill: { entries } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });

    await expect(
      subscriber.onSaleReceiptClosing({
        oldSaleReceipt: { entries, warehouseId: 1 } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });

    await expect(
      subscriber.onCreditNoteOpening({
        oldCreditNote: { entries } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });
  });

  it('skips allocation-required check on draft edits while enforcing on published edits', async () => {
    const validators = createValidatorsWithRealChecks();
    const subscriber = new BatchesSubscriber(validators);
    const entries = [{ itemId: 10, quantity: 1 }];

    await expect(
      subscriber.onSaleInvoiceEditing({
        saleInvoiceDTO: { delivered: false, entries } as any,
        oldSaleInvoice: { id: 1, deliveredAt: null } as any,
        trx: {} as any,
      }),
    ).resolves.toBeUndefined();

    await expect(
      subscriber.onSaleInvoiceEditing({
        saleInvoiceDTO: { delivered: false, entries } as any,
        oldSaleInvoice: { id: 1, deliveredAt: '2024-01-01' } as any,
        trx: {} as any,
      }),
    ).rejects.toMatchObject({
      errorType: BATCHES_ERRORS.BATCH_ALLOCATIONS_REQUIRED,
    });
  });
});

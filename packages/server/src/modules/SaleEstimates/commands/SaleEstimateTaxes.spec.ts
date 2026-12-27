import { DiscountType } from '@/common/types/Discount';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { ItemEntriesTaxTransactions } from '@/modules/TaxRates/ItemEntriesTaxTransactions.service';
import { SaleEstimateDTOTransformer } from './SaleEstimateDTOTransformer.service';
import { SaleEstimateConvertedSubscriber } from '../subscribers/SaleEstimateConvertedSubscriber';
import { CreateSaleInvoice } from '@/modules/SaleInvoices/commands/CreateSaleInvoice.service';

describe('SaleEstimate taxes DTO transformation & conversion', () => {
  const taxRates = [
    { id: 1, name: 'VAT 10%', code: 'VAT10', rate: 10 },
    { id: 2, name: 'GST 5%', code: 'GST5', rate: 5 },
  ];

  const makeDTOTransformer = (salesTaxEnabled = true) => {
    const taxRateModel = jest.fn(() => ({
      query: () => ({
        whereIn: jest.fn(async (_col: string, ids: any[]) =>
          taxRates.filter((r) => ids.includes(r.id) || ids.includes(r.code)),
        ),
      }),
    }));

    const featuresManager = {
      accessible: jest.fn().mockResolvedValue(salesTaxEnabled),
    };

    const taxDTOTransformer = new ItemEntriesTaxTransactions(
      (() => ItemEntry) as any,
      taxRateModel as any,
      featuresManager as any,
    );

    const setAccountsSpy = jest.fn(async (entries) => entries);
    const itemsEntriesService = {
      setItemsEntriesDefaultAccounts: async (entries: any) =>
        setAccountsSpy(entries),
    };

    const transformer = new SaleEstimateDTOTransformer(
      (() => ItemEntry) as any,
      { validateEstimateNoRequire: jest.fn() } as any,
      { transformDTO: async (dto: any) => dto } as any,
      { transformDTO: async (dto: any) => dto } as any,
      { getNextEstimateNumber: jest.fn().mockResolvedValue('EST-0001') } as any,
      {
        assocDefaultBrandingTemplate: () => async (dto: any) => dto,
      } as any,
      itemsEntriesService as any,
      taxDTOTransformer,
    );

    return transformer;
  };

  it('computes exclusive tax across multiple rates and line discounts', async () => {
    const transformer = makeDTOTransformer(true);
    const customer = { id: 1, currencyCode: 'USD' } as any;

    const model = await transformer.transformDTOToModel(
      {
        customerId: 1,
        estimateDate: new Date('2026-01-01'),
        expirationDate: new Date('2026-02-01'),
        isInclusiveTax: false,
        discount: 0,
        discountType: DiscountType.Amount,
        entries: [
          {
            itemId: 10,
            quantity: 2,
            rate: 100,
            discount: 10,
            discountType: DiscountType.Percentage,
            taxRateId: 1, // 10% on (200 - 20 = 180) => 18
          },
          {
            itemId: 11,
            quantity: 1,
            rate: 200,
            discount: 50,
            discountType: DiscountType.Amount,
            taxRateId: 2, // 5% on (200 - 50 = 150) => 7.5
          },
        ],
      } as any,
      customer,
    );

    expect(model.isInclusiveTax).toBe(false);
    expect(model.amount).toBe(330); // 180 + 150
    expect(model.taxAmountWithheld).toBeCloseTo(25.5, 5); // 18 + 7.5
    expect(model.entries[0].taxRateId).toBe(1);
    expect(model.entries[0].taxRate).toBe(10);
    expect(model.entries[0].isInclusiveTax).toBe(false);
    expect(model.entries[1].taxRateId).toBe(2);
    expect(model.entries[1].taxRate).toBe(5);
  });

  it('computes inclusive tax so subtotal includes tax and total does not double-count', async () => {
    const transformer = makeDTOTransformer(true);
    const customer = { id: 1, currencyCode: 'USD' } as any;

    const model = await transformer.transformDTOToModel(
      {
        customerId: 1,
        estimateDate: new Date('2026-01-01'),
        expirationDate: new Date('2026-02-01'),
        isInclusiveTax: true,
        discount: 0,
        discountType: DiscountType.Amount,
        entries: [
          {
            itemId: 10,
            quantity: 1,
            rate: 110,
            taxRateId: 1, // 10% inclusive of 110 => tax 10
          },
        ],
      } as any,
      customer,
    );

    expect(model.isInclusiveTax).toBe(true);
    expect(model.amount).toBe(110);
    expect(model.taxAmountWithheld).toBeCloseTo(10, 5);
    expect(model.entries[0].isInclusiveTax).toBe(true);
    expect(model.entries[0].taxRate).toBe(10);
  });

  it('resets taxAmountWithheld to 0 and clears entry tax fields when taxes are removed on edit', async () => {
    const transformer = makeDTOTransformer(true);
    const customer = { id: 1, currencyCode: 'USD' } as any;
    const oldEstimate = {
      id: 5,
      estimateNumber: 'EST-0005',
      isInclusiveTax: false,
      taxAmountWithheld: 20,
    } as any;

    const model = await transformer.transformDTOToModel(
      {
        customerId: 1,
        estimateDate: new Date('2026-01-01'),
        expirationDate: new Date('2026-02-01'),
        isInclusiveTax: false,
        discount: 0,
        discountType: DiscountType.Amount,
        entries: [
          {
            itemId: 10,
            quantity: 2,
            rate: 100,
          },
        ],
      } as any,
      customer,
      oldEstimate,
    );

    expect(model.taxAmountWithheld).toBe(0);
    expect(model.entries[0].taxRateId).toBeNull();
    expect(model.entries[0].taxRate).toBeNull();
  });

  it('marks source estimate as converted when an invoice is created from it', async () => {
    const convertEstimateToInvoice = jest.fn().mockResolvedValue(undefined);
    const subscriber = new SaleEstimateConvertedSubscriber({
      convertEstimateToInvoice,
    } as any);

    const trx = {} as any;
    await subscriber.handleConvertEstimateOnInvoiceCreated({
      saleInvoice: { id: 42 } as any,
      saleInvoiceDTO: { fromEstimateId: 7 } as any,
      saleInvoiceId: 42,
      trx,
    });

    expect(convertEstimateToInvoice).toHaveBeenCalledWith(7, 42, trx);
  });

  it('does not trigger conversion when invoice has no fromEstimateId', async () => {
    const convertEstimateToInvoice = jest.fn().mockResolvedValue(undefined);
    const subscriber = new SaleEstimateConvertedSubscriber({
      convertEstimateToInvoice,
    } as any);

    await subscriber.handleConvertEstimateOnInvoiceCreated({
      saleInvoice: { id: 42 } as any,
      saleInvoiceDTO: {} as any,
      saleInvoiceId: 42,
      trx: {} as any,
    });

    expect(convertEstimateToInvoice).not.toHaveBeenCalled();
  });

  it('inherits isInclusiveTax and preserves line taxRateId when creating an invoice from an estimate', async () => {
    const transformDTOToModel = jest.fn(async (_customer, dto) => ({
      ...dto,
      balance: 110,
    }));
    const saleInvoiceModel = jest.fn(() => ({
      query: () => ({
        upsertGraph: jest.fn(async (obj) => ({ id: 99, ...obj })),
      }),
    }));
    const saleEstimateModel = jest.fn(() => ({
      query: () => ({
        findById: jest.fn(() => ({
          throwIfNotFound: jest.fn(async () => ({
            id: 7,
            isInclusiveTax: true,
            isConvertedToInvoice: false,
          })),
        })),
      }),
    }));
    const customerModel = jest.fn(() => ({
      query: () => ({
        findById: jest.fn(() => ({
          throwIfNotFound: jest.fn(async () => ({
            id: 1,
            currencyCode: 'USD',
          })),
        })),
      }),
    }));

    const createSaleInvoice = new CreateSaleInvoice(
      {
        validateItemsIdsExistance: jest.fn(),
        validateNonSellableEntriesItems: jest.fn(),
        validateEntriesItemOrAccount: jest.fn(),
      } as any,
      { validateInvoiceNumberUnique: jest.fn() } as any,
      { transformDTOToModel } as any,
      { emitAsync: jest.fn() } as any,
      { validateEstimateNotConverted: jest.fn() } as any,
      { withTransaction: jest.fn(async (cb) => cb({})) } as any,
      { assertCanWrite: jest.fn() } as any,
      { syncEntriesAllocations: jest.fn() } as any,
      saleInvoiceModel as any,
      saleEstimateModel as any,
      customerModel as any,
    );

    const dto = {
      customerId: 1,
      fromEstimateId: 7,
      invoiceDate: new Date('2026-01-05'),
      dueDate: new Date('2026-02-05'),
      entries: [
        {
          index: 1,
          itemId: 10,
          quantity: 1,
          rate: 110,
          taxRateId: 1,
        },
      ],
    } as any;

    await createSaleInvoice.createSaleInvoice(dto);

    expect(transformDTOToModel).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
      expect.objectContaining({
        fromEstimateId: 7,
        isInclusiveTax: true,
        entries: [
          expect.objectContaining({
            taxRateId: 1,
          }),
        ],
      }),
      undefined,
      undefined,
    );
  });
});

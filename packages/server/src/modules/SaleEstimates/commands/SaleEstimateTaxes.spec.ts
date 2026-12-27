import { DiscountType } from '@/common/types/Discount';
import { events } from '@/common/events/events';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { ItemEntriesTaxTransactions } from '@/modules/TaxRates/ItemEntriesTaxTransactions.service';
import { WriteTaxTransactionsItemEntries } from '@/modules/TaxRates/WriteTaxTransactionsItemEntries';
import { CreateSaleInvoice } from '@/modules/SaleInvoices/commands/CreateSaleInvoice.service';
import { CommandSaleInvoiceDTOTransformer } from '@/modules/SaleInvoices/commands/CommandSaleInvoiceDTOTransformer.service';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { SaleEstimate } from '../models/SaleEstimate';
import { SaleEstimateDTOTransformer } from './SaleEstimateDTOTransformer.service';
import { ConvertSaleEstimate } from './ConvetSaleEstimate.service';
import { SaleEstimateConvertedSubscriber } from '../subscribers/SaleEstimateConvertedSubscriber';

describe('SaleEstimate taxes DTO transformation & conversion', () => {
  const taxRates = [
    { id: 1, name: 'VAT 10%', code: 'VAT10', rate: 10 },
    { id: 2, name: 'GST 5%', code: 'GST5', rate: 5 },
  ];

  const makeTaxDTOTransformer = (salesTaxEnabled = true) => {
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

    return new ItemEntriesTaxTransactions(
      (() => ItemEntry) as any,
      taxRateModel as any,
      featuresManager as any,
    );
  };

  const makeEstimateDTOTransformer = (salesTaxEnabled = true) => {
    const taxDTOTransformer = makeTaxDTOTransformer(salesTaxEnabled);
    const setAccountsSpy = jest.fn(async (entries) => entries);

    return new SaleEstimateDTOTransformer(
      (() => ItemEntry) as any,
      { validateEstimateNoRequire: jest.fn() } as any,
      { transformDTO: async (dto: any) => dto } as any,
      { transformDTO: async (dto: any) => dto } as any,
      { getNextEstimateNumber: jest.fn().mockResolvedValue('EST-0001') } as any,
      {
        assocDefaultBrandingTemplate: () => async (dto: any) => dto,
      } as any,
      {
        setItemsEntriesDefaultAccounts: async (entries: any) =>
          setAccountsSpy(entries),
      } as any,
      taxDTOTransformer,
    );
  };

  const makeInvoiceDTOTransformer = (salesTaxEnabled = true) => {
    const taxDTOTransformer = makeTaxDTOTransformer(salesTaxEnabled);
    const setAccountsSpy = jest.fn(async (entries) => entries);

    return new CommandSaleInvoiceDTOTransformer(
      { transformDTO: async (dto: any) => dto } as any,
      { transformDTO: async (dto: any) => dto } as any,
      {
        setItemsEntriesDefaultAccounts: async (entries: any) =>
          setAccountsSpy(entries),
      } as any,
      { validateInvoiceNoRequire: jest.fn() } as any,
      { getNextInvoiceNumber: jest.fn().mockResolvedValue('INV-0001') } as any,
      taxDTOTransformer,
      {
        assocDefaultBrandingTemplate: () => async (dto: any) => dto,
      } as any,
      { getSystemUser: jest.fn().mockResolvedValue({ id: 1 }) } as any,
    );
  };

  it('computes exclusive tax across multiple rates and preserves line-discounted subtotal', async () => {
    const transformer = makeEstimateDTOTransformer(true);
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
            taxRateId: 1, // 10% on 200 => 20
          },
          {
            itemId: 11,
            quantity: 1,
            rate: 200,
            discount: 50,
            discountType: DiscountType.Amount,
            taxRateId: 2, // 5% on 200 => 10
          },
        ],
      } as any,
      customer,
    );

    expect(model.isInclusiveTax).toBe(false);
    expect(model.amount).toBe(330); // (200 - 20) + (200 - 50)
    expect(model.taxAmountWithheld).toBeCloseTo(30, 5); // 20 + 10
    expect(model.entries[0].taxRateId).toBe(1);
    expect(model.entries[0].taxRate).toBe(10);
    expect(model.entries[0].isInclusiveTax).toBe(false);
    expect(model.entries[1].taxRateId).toBe(2);
    expect(model.entries[1].taxRate).toBe(5);
  });

  it('computes inclusive tax so subtotal includes tax and total does not double-count', async () => {
    const transformer = makeEstimateDTOTransformer(true);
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

  it('matches SaleInvoice subtotal, taxAmountWithheld, and total on estimate-to-invoice conversion with line discount and exclusive tax', async () => {
    const estimateTransformer = makeEstimateDTOTransformer(true);
    const invoiceTransformer = makeInvoiceDTOTransformer(true);
    const customer = { id: 1, currencyCode: 'USD' } as any;

    const entries = [
      {
        itemId: 10,
        quantity: 1,
        rate: 200,
        discount: 10,
        discountType: DiscountType.Percentage,
        taxRateId: 1, // 10%
      },
    ];

    const estimateObj = await estimateTransformer.transformDTOToModel(
      {
        customerId: 1,
        estimateDate: new Date('2026-01-01'),
        expirationDate: new Date('2026-02-01'),
        isInclusiveTax: false,
        discount: 0,
        discountType: DiscountType.Amount,
        entries,
      } as any,
      customer,
    );

    const invoiceObj = await invoiceTransformer.transformDTOToModel(customer, {
      customerId: 1,
      fromEstimateId: 7,
      invoiceDate: new Date('2026-01-05'),
      dueDate: new Date('2026-02-05'),
      isInclusiveTax: estimateObj.isInclusiveTax,
      discount: 0,
      discountType: DiscountType.Amount,
      entries,
    } as any);

    const estimateModel = Object.assign(new SaleEstimate(), estimateObj);
    const invoiceModel = Object.assign(new SaleInvoice(), invoiceObj);

    expect(estimateModel.subtotal).toBe(180);
    expect(invoiceModel.subtotal).toBe(180);
    expect(invoiceModel.balance).toBe(180);
    expect(estimateModel.taxAmountWithheld).toBe(20);
    expect(invoiceModel.taxAmountWithheld).toBe(20);
    expect(estimateModel.total).toBe(200);
    expect(invoiceModel.total).toBe(200);
  });

  it('matches SaleInvoice subtotal, taxAmountWithheld, and total on estimate-to-invoice conversion with line discount and inclusive tax', async () => {
    const estimateTransformer = makeEstimateDTOTransformer(true);
    const invoiceTransformer = makeInvoiceDTOTransformer(true);
    const customer = { id: 1, currencyCode: 'USD' } as any;

    const entries = [
      {
        itemId: 10,
        quantity: 1,
        rate: 200,
        discount: 10,
        discountType: DiscountType.Percentage,
        taxRateId: 1, // 10% inclusive
      },
    ];

    const estimateObj = await estimateTransformer.transformDTOToModel(
      {
        customerId: 1,
        estimateDate: new Date('2026-01-01'),
        expirationDate: new Date('2026-02-01'),
        isInclusiveTax: true,
        discount: 0,
        discountType: DiscountType.Amount,
        entries,
      } as any,
      customer,
    );

    const invoiceObj = await invoiceTransformer.transformDTOToModel(customer, {
      customerId: 1,
      fromEstimateId: 7,
      invoiceDate: new Date('2026-01-05'),
      dueDate: new Date('2026-02-05'),
      isInclusiveTax: estimateObj.isInclusiveTax,
      discount: 0,
      discountType: DiscountType.Amount,
      entries,
    } as any);

    const estimateModel = Object.assign(new SaleEstimate(), estimateObj);
    const invoiceModel = Object.assign(new SaleInvoice(), invoiceObj);

    expect(estimateModel.subtotal).toBe(180);
    expect(invoiceModel.subtotal).toBe(180);
    expect(estimateModel.taxAmountWithheld).toBeCloseTo(
      invoiceModel.taxAmountWithheld,
      5,
    );
    expect(estimateModel.total).toBe(180);
    expect(invoiceModel.total).toBe(180);
  });

  it('resets taxAmountWithheld to 0 and clears entry tax fields when taxes are removed on edit', async () => {
    const transformer = makeEstimateDTOTransformer(true);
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

  it('emits webhook-compatible payload on ConvertSaleEstimate', async () => {
    const existingEstimate = { id: 7, estimateNumber: 'EST-0007' };
    const patch = jest.fn().mockResolvedValue(1);
    const emitAsync = jest.fn().mockResolvedValue([]);
    const saleEstimateModel = jest.fn(() => ({
      query: () => ({
        findById: () => ({
          throwIfNotFound: async () => existingEstimate,
        }),
        where: () => ({ patch }),
      }),
    }));

    const service = new ConvertSaleEstimate(
      { emitAsync } as any,
      saleEstimateModel as any,
    );
    const trx = {} as any;

    await service.convertEstimateToInvoice(7, 42, trx);

    expect(patch).toHaveBeenCalledWith(
      expect.objectContaining({
        convertedToInvoiceId: 42,
        convertedToInvoiceAt: expect.any(String),
      }),
    );
    expect(emitAsync).toHaveBeenCalledWith(
      events.saleEstimate.onConvertedToInvoice,
      expect.objectContaining({
        saleEstimateId: 7,
        saleEstimate: expect.objectContaining({
          id: 7,
          convertedToInvoiceId: 42,
        }),
        trx,
      }),
    );
  });

  it('locks estimate with forUpdate inside transaction and inherits isInclusiveTax on CreateSaleInvoice', async () => {
    const transformDTOToModel = jest.fn(async (_customer, dto) => ({
      ...dto,
      balance: 110,
    }));
    const forUpdate = jest.fn(() => ({
      throwIfNotFound: jest.fn(async () => ({
        id: 7,
        isInclusiveTax: true,
        isConvertedToInvoice: false,
      })),
    }));
    const saleInvoiceModel = jest.fn(() => ({
      query: () => ({
        upsertGraph: jest.fn(async (obj) => ({ id: 99, ...obj })),
      }),
    }));
    const saleEstimateModel = jest.fn(() => ({
      query: (trxArg?: any) => ({
        findById: jest.fn(() =>
          trxArg
            ? { forUpdate }
            : {
                throwIfNotFound: jest.fn(async () => ({
                  id: 7,
                  isInclusiveTax: true,
                  isConvertedToInvoice: false,
                })),
              },
        ),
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
      { withTransaction: jest.fn(async (cb) => cb({ isTrx: true })) } as any,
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

    expect(forUpdate).toHaveBeenCalled();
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

  it('rewrites tax transactions sequentially and deletes even when SALES_TAX feature is off', async () => {
    const order: string[] = [];
    const del = jest.fn(async () => {
      order.push('delete');
      return 1;
    });
    const upsertGraph = jest.fn(async () => {
      order.push('upsert');
      return [];
    });

    const service = new WriteTaxTransactionsItemEntries(
      (() => ({
        query: () => ({
          where: () => ({ delete: del }),
          upsertGraph,
        }),
      })) as any,
      (() => ({
        query: () => ({
          whereIn: jest.fn(async () => [{ id: 1, rate: 10 }]),
        }),
      })) as any,
      { accessible: jest.fn().mockResolvedValue(true) } as any,
    );

    await service.rewriteTaxRateTransactionsFromItemEntries(
      [
        {
          taxRateId: 1,
          referenceType: 'SaleEstimate',
          referenceId: 5,
          taxRate: 10,
        } as any,
      ],
      'SaleEstimate',
      5,
    );

    expect(order).toEqual(['delete', 'upsert']);

    // Now test deletion when SALES_TAX feature flag is disabled
    const deleteWhenDisabled = jest.fn().mockResolvedValue(1);
    const serviceDisabled = new WriteTaxTransactionsItemEntries(
      (() => ({
        query: () => ({
          where: () => ({ delete: deleteWhenDisabled }),
        }),
      })) as any,
      jest.fn() as any,
      { accessible: jest.fn().mockResolvedValue(false) } as any,
    );

    await serviceDisabled.removeTaxTransactionsFromItemEntries(
      5,
      'SaleEstimate',
    );
    expect(deleteWhenDisabled).toHaveBeenCalled();
  });
});

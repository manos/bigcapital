import * as R from 'ramda';
import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { omit, sumBy } from 'lodash';
import * as composeAsync from 'async/compose';
import { SaleEstimateValidators } from './SaleEstimateValidators.service';
import { formatDateFields } from '@/utils/format-date-fields';
import * as moment from 'moment';
import { SaleEstimateIncrement } from './SaleEstimateIncrement.service';
import { BranchTransactionDTOTransformer } from '@/modules/Branches/integrations/BranchTransactionDTOTransform';
import { WarehouseTransactionDTOTransform } from '@/modules/Warehouses/Integrations/WarehouseTransactionDTOTransform';
import { assocItemEntriesDefaultIndex } from '@/utils/associate-item-entries-index';
import { BrandingTemplateDTOTransformer } from '@/modules/PdfTemplate/BrandingTemplateDTOTransformer';
import { ItemsEntriesService } from '@/modules/Items/ItemsEntries.service';
import { ItemEntriesTaxTransactions } from '@/modules/TaxRates/ItemEntriesTaxTransactions.service';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { SaleEstimate } from '../models/SaleEstimate';
import { Customer } from '@/modules/Customers/models/Customer';
import { ISaleEstimateDTO } from '../types/SaleEstimates.types';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { CommandSaleEstimateDto } from '../dtos/SaleEstimate.dto';

@Injectable()
export class SaleEstimateDTOTransformer {
  constructor(
    @Inject(ItemEntry.name)
    private itemEntryModel: TenantModelProxy<typeof ItemEntry>,

    private readonly validators: SaleEstimateValidators,
    private readonly branchDTOTransform: BranchTransactionDTOTransformer,
    private readonly warehouseDTOTransform: WarehouseTransactionDTOTransform,
    private readonly estimateIncrement: SaleEstimateIncrement,
    private readonly brandingTemplatesTransformer: BrandingTemplateDTOTransformer,
    private readonly itemsEntriesService: ItemsEntriesService,
    private readonly taxDTOTransformer: ItemEntriesTaxTransactions,
  ) {}

  /**
   * Transform create DTO object to model object.
   * @param {CommandSaleEstimateDto} estimateDTO - Sale estimate DTO.
   * @param {Customer} paymentCustomer - Payment customer.
   * @param {SaleEstimate} oldSaleEstimate - Old sale estimate.
   * @param {Knex.Transaction} trx - Optional database transaction.
   * @return {Promise<SaleEstimate>}
   */
  async transformDTOToModel(
    estimateDTO: CommandSaleEstimateDto,
    paymentCustomer: Customer,
    oldSaleEstimate?: SaleEstimate,
    _trx?: Knex.Transaction,
  ): Promise<SaleEstimate> {
    const amount = sumBy(estimateDTO.entries, (e) =>
      this.itemEntryModel().calcAmount(e),
    );
    // Retrieve the next estimate number.
    const autoNextNumber = await this.estimateIncrement.getNextEstimateNumber();

    // Retrieve the next estimate number.
    const estimateNumber =
      estimateDTO.estimateNumber ||
      oldSaleEstimate?.estimateNumber ||
      autoNextNumber;

    // Validate the sale estimate number require.
    this.validators.validateEstimateNoRequire(estimateNumber);

    const isInclusiveTax = Boolean(estimateDTO.isInclusiveTax);
    const initialEntries = estimateDTO.entries.map((entry) => ({
      referenceType: 'SaleEstimate',
      isInclusiveTax,
      ...omit(entry, ['amount', 'batches']),
    }));
    const asyncEntries = await composeAsync(
      // Associate tax rate from tax id to entries.
      this.taxDTOTransformer.assocTaxRateFromTaxIdToEntries,
      // Associate tax rate id from tax code to entries.
      this.taxDTOTransformer.assocTaxRateIdFromCodeToEntries,
      // Sets default cost and sell account to estimate items entries.
      this.itemsEntriesService.setItemsEntriesDefaultAccounts,
    )(initialEntries);

    const entries = R.compose(
      // Clear stale tax fields if the entry has no tax rate assigned.
      R.map((entry: any) => ({
        ...entry,
        taxRateId: entry.taxRateId ?? null,
        taxRate: entry.taxRateId ? (entry.taxRate ?? null) : null,
      })),
      // Remove tax code from entries.
      R.map(R.omit(['taxCode'])),
      // Associate default index to item entries.
      assocItemEntriesDefaultIndex,
    )(asyncEntries);

    const initialDTO = {
      amount,
      ...formatDateFields(
        omit(estimateDTO, ['delivered', 'entries', 'attachments']),
        ['estimateDate', 'expirationDate'],
      ),
      isInclusiveTax,
      taxAmountWithheld: 0,
      currencyCode: paymentCustomer.currencyCode,
      exchangeRate: estimateDTO.exchangeRate || 1,
      ...(estimateNumber ? { estimateNumber } : {}),
      entries,
      // Avoid rewrite the deliver date in edit mode when already published.
      ...(estimateDTO.delivered &&
        !oldSaleEstimate?.deliveredAt && {
          deliveredAt: moment().toMySqlDateTime(),
        }),
    };
    const asyncDto = await composeAsync(
      this.branchDTOTransform.transformDTO<SaleEstimate>,
      this.warehouseDTOTransform.transformDTO<SaleEstimate>,

      // Assigns the default branding template id to the estimate DTO.
      this.brandingTemplatesTransformer.assocDefaultBrandingTemplate(
        'SaleEstimate',
      ),
    )(initialDTO);

    return R.compose(this.taxDTOTransformer.assocTaxAmountWithheldFromEntries)(
      asyncDto,
    ) as SaleEstimate;
  }

  /**
   * Retrieve estimate number to object model.
   * @param {ISaleEstimateDTO} saleEstimateDTO
   * @param {ISaleEstimate} oldSaleEstimate
   */
  public async transformEstimateNumberToModel(
    saleEstimateDTO: ISaleEstimateDTO,
    oldSaleEstimate?: SaleEstimate,
  ): Promise<string> {
    const autoNextNumber = await this.estimateIncrement.getNextEstimateNumber();

    if (saleEstimateDTO.estimateNumber) {
      return saleEstimateDTO.estimateNumber;
    }
    return oldSaleEstimate ? oldSaleEstimate.estimateNumber : autoNextNumber;
  }
}

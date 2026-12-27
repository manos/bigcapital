import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateSaleEstimate } from './CreateSaleEstimate.service';
import { transformSaleEstimateToDuplicateDTO } from './DuplicateSaleEstimate.utils';
import { SaleEstimate } from '../models/SaleEstimate';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { SettingsStore } from '@/modules/Settings/SettingsStore';
import { SETTINGS_PROVIDER } from '@/modules/Settings/Settings.types';
import { resolveDuplicateNumberFromSettings } from '@/utils/duplicate-transaction';

const SALE_ESTIMATES_SETTINGS_GROUP = 'sales_estimates';

@Injectable()
export class DuplicateSaleEstimate {
  constructor(
    private readonly createSaleEstimateService: CreateSaleEstimate,

    @Inject(SETTINGS_PROVIDER)
    private readonly settingsStore: () => Promise<SettingsStore>,

    @Inject(SaleEstimate.name)
    private readonly saleEstimateModel: TenantModelProxy<typeof SaleEstimate>,
  ) {}

  public async duplicateSaleEstimate(
    saleEstimateId: number,
  ): Promise<SaleEstimate> {
    const saleEstimate = await this.saleEstimateModel()
      .query()
      .findById(saleEstimateId)
      .withGraphFetched('[entries]');

    if (!saleEstimate) {
      throw new NotFoundException('Sale estimate not found.');
    }

    const { transactionNumber: estimateNumber } =
      await resolveDuplicateNumberFromSettings(
        this.settingsStore,
        SALE_ESTIMATES_SETTINGS_GROUP,
        saleEstimate.estimateNumber,
        (candidate) => this.isEstimateNumberTaken(candidate),
      );

    const estimateDTO = transformSaleEstimateToDuplicateDTO(saleEstimate, {
      estimateNumber,
    });

    return this.createSaleEstimateService.createEstimate(estimateDTO);
  }

  private async isEstimateNumberTaken(
    estimateNumber: string,
  ): Promise<boolean> {
    const existing = await this.saleEstimateModel()
      .query()
      .findOne('estimate_number', estimateNumber);

    return Boolean(existing);
  }
}

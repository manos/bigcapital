import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBill } from './CreateBill.service';
import { transformBillToDuplicateDTO } from './DuplicateBill.utils';
import { Bill } from '../models/Bill';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';

@Injectable()
export class DuplicateBill {
  constructor(
    private readonly createBillService: CreateBill,

    @Inject(Bill.name)
    private readonly billModel: TenantModelProxy<typeof Bill>,
  ) {}

  public async duplicateBill(billId: number): Promise<Bill> {
    const bill = await this.billModel()
      .query()
      .findById(billId)
      .withGraphFetched('[entries]');

    if (!bill) {
      throw new NotFoundException('Bill not found.');
    }

    const billDTO = transformBillToDuplicateDTO(bill);

    return this.createBillService.createBill(billDTO);
  }
}

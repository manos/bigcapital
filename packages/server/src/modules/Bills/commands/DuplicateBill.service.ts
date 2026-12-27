import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateBill } from './CreateBill.service';
import { transformBillToDuplicateDTO } from './DuplicateBill.utils';
import { Bill } from '../models/Bill';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { resolveDuplicateTransactionNumber } from '@/utils/duplicate-transaction';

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

    const { transactionNumber: billNumber } =
      await resolveDuplicateTransactionNumber(
        { autoIncrement: false, prefix: '', nextNumber: '' },
        bill.billNumber,
        (candidate) => this.isBillNumberTaken(candidate),
        { requireNumberWhenAutoDisabled: false },
      );

    const billDTO = transformBillToDuplicateDTO(bill, { billNumber });

    return this.createBillService.createBill(billDTO);
  }

  private async isBillNumberTaken(billNumber: string): Promise<boolean> {
    const existing = await this.billModel()
      .query()
      .findOne('bill_number', billNumber);

    return Boolean(existing);
  }
}

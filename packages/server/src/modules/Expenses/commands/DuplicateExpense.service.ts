import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CreateExpense } from './CreateExpense.service';
import { transformExpenseToDuplicateDTO } from './DuplicateExpense.utils';
import { Expense } from '../models/Expense.model';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';

@Injectable()
export class DuplicateExpense {
  constructor(
    private readonly createExpenseService: CreateExpense,

    @Inject(Expense.name)
    private readonly expenseModel: TenantModelProxy<typeof Expense>,
  ) {}

  public async duplicateExpense(expenseId: number): Promise<Expense> {
    const expense = await this.expenseModel()
      .query()
      .findById(expenseId)
      .withGraphFetched('[categories]');

    if (!expense) {
      throw new NotFoundException('Expense not found.');
    }

    const expenseDTO = transformExpenseToDuplicateDTO(expense);

    return this.createExpenseService.newExpense(expenseDTO);
  }
}

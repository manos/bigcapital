import {
  computeDuplicateDates,
  pickDefined,
} from '@/utils/duplicate-transaction';
import { CreateExpenseDto } from '../dtos/Expense.dto';

const DUPLICATED_EXPENSE_FIELDS = [
  'referenceNo',
  'description',
  'exchangeRate',
  'currencyCode',
  'payeeId',
  'branchId',
] as const;

const DUPLICATED_EXPENSE_CATEGORY_FIELDS = [
  'expenseAccountId',
  'amount',
  'description',
  'projectId',
] as const;

export const transformExpenseToDuplicateDTO = (
  expense: Record<string, any>,
): CreateExpenseDto => {
  const { date: paymentDate } = computeDuplicateDates();
  const categories = [...(expense.categories ?? [])]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((category, index) => ({
      index: index + 1,
      ...pickDefined(category, DUPLICATED_EXPENSE_CATEGORY_FIELDS),
      ...(category.landedCost === null || category.landedCost === undefined
        ? {}
        : { landedCost: Boolean(category.landedCost) }),
    }));

  return {
    ...pickDefined(expense, DUPLICATED_EXPENSE_FIELDS),
    paymentAccountId: expense.paymentAccountId,
    paymentDate,
    publish: false,
    categories,
  } as CreateExpenseDto;
};

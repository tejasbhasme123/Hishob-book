import type { ExpenseInput } from '../types';
import type { ExpenseFormValues } from '../utils/validation';
import { getTodayKey } from '../utils/date';

export function createExpenseFormValues(selectedMonth: string, initialValues?: ExpenseInput, today = getTodayKey()): ExpenseFormValues {
  return {
    category_id: initialValues?.category_id ?? 0,
    amount: initialValues ? initialValues.amount.toFixed(2) : '',
    payment_source: initialValues?.payment_source ?? 'salary',
    expense_date: initialValues?.expense_date ?? (selectedMonth === today.slice(0, 7) ? today : `${selectedMonth}-01`),
    note: initialValues?.note ?? '',
  };
}

// Called only after expenseFormSchema succeeds; category IDs remain numeric.
export function toExpenseInput(values: ExpenseFormValues): ExpenseInput {
  return { ...values, amount: Number(values.amount), note: values.note || null };
}
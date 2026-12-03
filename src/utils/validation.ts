import { z } from 'zod';
import { getMonthDateBounds, getMonthLabel, isValidDateKey, isValidMonthKey } from './date';

// Bound values to amounts with reliably representable paise; normalize at the repository boundary.
export const amountSchema = z.number().finite().positive('Amount must be greater than zero.').max(1_000_000_000, 'Amount is too large.').refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.0001, 'Use at most two decimal places.');
export const amountTextSchema = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount with at most two decimal places.').refine((value) => amountSchema.safeParse(Number(value)).success, 'Enter an amount greater than zero, up to Rs. 1,000,000,000.');
export const walletBalanceSchema = z.number().finite().min(0).max(1_000_000_000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.0001, 'Use at most two decimal places.');
export const walletBalanceTextSchema = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount with at most two decimal places.').refine((value) => walletBalanceSchema.safeParse(Number(value)).success, 'Enter zero or a positive balance, up to Rs. 1,000,000,000.');
export const paymentSourceSchema = z.enum(['salary', 'amazon_pay']);
export const categoryTypeSchema = z.enum(['expense', 'investment']);
export const monthSchema = z.string().refine(isValidMonthKey, 'Use a valid month: YYYY-MM.');
export const categoryNameSchema = z.string().trim().min(1, 'Enter a category name.').max(60, 'Use at most 60 characters.');
export const expenseInputSchema = z.object({
  category_id: z.number().int().positive('Select a category.'),
  amount: amountSchema,
  payment_source: paymentSourceSchema.default('salary'),
  expense_date: z.string().refine(isValidDateKey, 'Enter a valid date: YYYY-MM-DD.'),
  note: z.string().trim().max(500, 'Use at most 500 characters.').nullable().optional(),
});
export const expenseFormSchema = z.object({
  category_id: z.number().int().positive('Select a category.'),
  amount: amountTextSchema,
  payment_source: paymentSourceSchema,
  expense_date: z.string().refine(isValidDateKey, 'Enter a valid date: YYYY-MM-DD.'),
  note: z.string().trim().max(500, 'Use at most 500 characters.'),
});
export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;

// Add uses a month-scoped resolver; Edit keeps the existing cross-month contract.
export function createExpenseFormSchema(restrictToMonth?: string) {
  const bounds = restrictToMonth ? getMonthDateBounds(restrictToMonth) : undefined;
  return expenseFormSchema.refine(
    (values) => !bounds || (values.expense_date >= bounds.first && values.expense_date <= bounds.last),
    { path: ['expense_date'], message: `Choose a date in ${restrictToMonth ? getMonthLabel(restrictToMonth) : 'the selected month'}.` },
  );
}
import { describe, expect, it } from 'vitest';
import { createExpenseFormValues, toExpenseInput } from './expenseFormValues';
import { friendlyError } from './errors';
import { amountTextSchema, createExpenseFormSchema, expenseFormSchema, walletBalanceTextSchema } from '../utils/validation';

describe('Expense form contracts', () => {
  it('uses today only for the current month, otherwise its first day', () => {
    expect(createExpenseFormValues('2026-11', undefined, '2026-11-30').expense_date).toBe('2026-11-30');
    expect(createExpenseFormValues('2026-10', undefined, '2026-11-30').expense_date).toBe('2026-10-01');
    expect(createExpenseFormValues('2027-01', undefined, '2026-11-30').expense_date).toBe('2027-01-01');
  });
  it('preserves an edited expense date even when another month is selected', () => {
    expect(createExpenseFormValues('2026-11', { category_id: 4, amount: 12.5, expense_date: '2026-10-04', note: null })).toEqual({
      category_id: 4, amount: '12.50', expense_date: '2026-10-04', note: '', payment_source: 'salary',
    });
  });
  it('rejects out-of-month add dates at save validation, including adjacent months and years', () => {
    const schema = createExpenseFormSchema('2024-02');
    const values = { category_id: 1, amount: '10.00', payment_source: 'salary', note: '' };
    for (const expense_date of ['2024-02-01', '2024-02-29']) {
      expect(schema.safeParse({ ...values, expense_date }).success).toBe(true);
    }
    for (const expense_date of ['2024-01-31', '2024-03-01', '2023-02-10', '2024-02-30']) {
      const result = schema.safeParse({ ...values, expense_date });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues.some((issue) => issue.path[0] === 'expense_date')).toBe(true);
    }
    expect(createExpenseFormSchema('2025-02').safeParse({ ...values, expense_date: '2025-02-29' }).success).toBe(false);
  });
  it('keeps edit save validation unrestricted across months and years', () => {
    const schema = createExpenseFormSchema();
    for (const expense_date of ['2024-02-29', '2026-12-31', '2027-01-01']) {
      expect(schema.safeParse({ category_id: 1, amount: '10.00', payment_source: 'amazon_pay', expense_date, note: '' }).success).toBe(true);
    }
  });
  it('starts with the numeric category placeholder and no fabricated amount', () => {
    const values = createExpenseFormValues('2026-11');
    expect(values.category_id).toBe(0);
    expect(values.amount).toBe('');
    expect(values.payment_source).toBe('salary');
    expect(expenseFormSchema.safeParse(values).success).toBe(false);
  });
  it('converts schema-validated amounts and retains numeric category IDs', () => {
    const parsed = expenseFormSchema.parse({ category_id: 2, amount: ' 123.45 ', expense_date: '2024-02-29', note: '  Lunch  ', payment_source: 'amazon_pay' });
    expect(toExpenseInput(parsed)).toEqual({ category_id: 2, amount: 123.45, expense_date: '2024-02-29', note: 'Lunch', payment_source: 'amazon_pay' });
    expect(toExpenseInput({ ...parsed, note: '' }).note).toBeNull();
  });
  it.each(['0', '-1', '1.234', 'NaN', 'Infinity', '1e2', '1,000', '1000000001'])('rejects invalid budget and expense amount %s', (amount) => {
    expect(amountTextSchema.safeParse(amount).success).toBe(false);
  });
  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-01', '0000-01-01'])('rejects invalid expense date %s', (expense_date) => {
    expect(expenseFormSchema.safeParse({ category_id: 1, amount: '1.00', expense_date, note: '', payment_source: 'salary' }).success).toBe(false);
  });
  it('rejects string category IDs and placeholder IDs', () => {
    const valid = { amount: '1.00', expense_date: '2026-11-30', note: '', payment_source: 'salary' };
    expect(expenseFormSchema.safeParse({ ...valid, category_id: '1' }).success).toBe(false);
    expect(expenseFormSchema.safeParse({ ...valid, category_id: 0 }).success).toBe(false);
  });
  it('loads the saved source for editing and requires an explicit valid form source', () => {
    const values = createExpenseFormValues('2026-12', { category_id: 1, amount: 10, expense_date: '2026-11-01', payment_source: 'amazon_pay' });
    expect(values.payment_source).toBe('amazon_pay');
    expect(expenseFormSchema.safeParse(values).success).toBe(true);
    expect(expenseFormSchema.safeParse({ ...values, payment_source: 'cash' }).success).toBe(false);
    expect(expenseFormSchema.safeParse({ ...values, payment_source: undefined }).success).toBe(false);
  });
  it('accepts zero only for wallet balance corrections, not topups or Salary budgets', () => {
    expect(walletBalanceTextSchema.parse(' 0.00 ')).toBe('0.00');
    expect(walletBalanceTextSchema.parse('100.25')).toBe('100.25');
    expect(amountTextSchema.safeParse('0.00').success).toBe(false);
    for (const invalid of ['', '-1', '1.001', 'NaN', 'Infinity', '1e2', '1,000', '1000000001']) {
      expect(walletBalanceTextSchema.safeParse(invalid).success).toBe(false);
    }
  });
});

describe('Friendly local errors', () => {
  it('keeps actionable repository errors', () => {
    const message = 'This category has linked expenses and cannot be deleted.';
    expect(friendlyError(new Error(message))).toBe(message);
  });
  it('does not expose raw database internals', () => {
    expect(friendlyError(new Error('SQLITE_BUSY SELECT * FROM expenses'), 'Please retry.')).toBe('Please retry.');
    expect(friendlyError(null, 'Please retry.')).toBe('Please retry.');
  });
});
import type { CategoryExpenseTotal, ExpenseInput, ExpenseWithCategory, MonthlyOutflowTotals } from '../types';
import { expenseInputSchema, monthSchema } from '../utils/validation';
import { getDatabase } from './database';

export async function addExpense(input: ExpenseInput): Promise<number> {
  const value = expenseInputSchema.parse(input);
  const db = await getDatabase();
  const now = new Date().toISOString();
  const result = await db.runAsync(`INSERT INTO expenses
    (category_id, amount, expense_date, month_key, note, created_at, updated_at, payment_source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  value.category_id, Math.round(value.amount * 100) / 100, value.expense_date, value.expense_date.slice(0, 7), value.note || null, now, now, value.payment_source);
  return result.lastInsertRowId;
}

export async function getExpensesByMonth(monthKey: string): Promise<ExpenseWithCategory[]> {
  monthSchema.parse(monthKey);
  const db = await getDatabase();
  return db.getAllAsync<ExpenseWithCategory>(`SELECT e.*, c.name AS category_name, c.type AS category_type FROM expenses e
    JOIN categories c ON c.id = e.category_id WHERE e.month_key = ? ORDER BY e.expense_date DESC, e.id DESC`, monthKey);
}

export const EXPENSE_PAGE_SIZE = 20;
export type ExpensePage = { items: ExpenseWithCategory[]; total: number; page: number; pageCount: number };

export async function getExpensesPageByMonth(monthKey: string, requestedPage: number): Promise<ExpensePage> {
  monthSchema.parse(monthKey);
  if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) throw new Error('Page must be a positive safe integer.');
  const db = await getDatabase();
  let result!: ExpensePage;
  // Count, clamp and rows share a snapshot, including on the serialized web connection.
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const count = await transaction.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM expenses WHERE month_key = ?', monthKey);
    const total = count?.total ?? 0;
    const pageCount = Math.max(1, Math.ceil(total / EXPENSE_PAGE_SIZE));
    const page = Math.min(requestedPage, pageCount);
    const items = await transaction.getAllAsync<ExpenseWithCategory>(`SELECT e.*, c.name AS category_name, c.type AS category_type FROM expenses e
      JOIN categories c ON c.id = e.category_id WHERE e.month_key = ?
      ORDER BY e.expense_date DESC, e.id DESC LIMIT ? OFFSET ?`, monthKey, EXPENSE_PAGE_SIZE, (page - 1) * EXPENSE_PAGE_SIZE);
    result = { items, total, page, pageCount };
  });
  return result;
}

export async function getExpenseById(id: number): Promise<ExpenseWithCategory | null> {
  const db = await getDatabase();
  return db.getFirstAsync<ExpenseWithCategory>(`SELECT e.*, c.name AS category_name, c.type AS category_type FROM expenses e
    JOIN categories c ON c.id = e.category_id WHERE e.id = ?`, id);
}

export async function updateExpense(id: number, input: ExpenseInput): Promise<void> {
  const value = expenseInputSchema.parse(input);
  const db = await getDatabase();
  const result = await db.runAsync(`UPDATE expenses SET category_id = ?, amount = ?, expense_date = ?,
    month_key = ?, note = ?, payment_source = ?, updated_at = ? WHERE id = ?`, value.category_id, Math.round(value.amount * 100) / 100,
  value.expense_date, value.expense_date.slice(0, 7), value.note || null, value.payment_source, new Date().toISOString(), id);
  if (!result.changes) throw new Error('Transaction not found.');
}

export async function deleteExpense(id: number): Promise<void> {
  const db = await getDatabase();
  const result = await db.runAsync('DELETE FROM expenses WHERE id = ?', id);
  if (!result.changes) throw new Error('Transaction not found.');
}

export async function getTotalExpensesByMonth(monthKey: string): Promise<number> {
  return (await getMonthlyOutflowTotals(monthKey)).expenses;
}

export async function getMonthlyOutflowTotals(monthKey: string): Promise<MonthlyOutflowTotals> {
  monthSchema.parse(monthKey);
  const db = await getDatabase();
  const row = await db.getFirstAsync<MonthlyOutflowTotals>(`SELECT
    COALESCE(ROUND(SUM(CASE WHEN c.type = 'expense' THEN e.amount ELSE 0 END), 2), 0) AS expenses,
    COALESCE(ROUND(SUM(CASE WHEN c.type = 'investment' THEN e.amount ELSE 0 END), 2), 0) AS investments,
    COALESCE(ROUND(SUM(e.amount), 2), 0) AS grand_total
    FROM expenses e JOIN categories c ON c.id = e.category_id WHERE e.month_key = ?`, monthKey);
  return row ?? { expenses: 0, investments: 0, grand_total: 0 };
}

export async function getExpensesGroupedByCategory(monthKey: string): Promise<CategoryExpenseTotal[]> {
  monthSchema.parse(monthKey);
  const db = await getDatabase();
  return db.getAllAsync<CategoryExpenseTotal>(`SELECT c.id AS category_id, c.name AS category_name, c.type AS category_type, ROUND(SUM(e.amount), 2) AS total
    FROM expenses e JOIN categories c ON c.id = e.category_id WHERE e.month_key = ?
    GROUP BY c.id, c.name, c.type ORDER BY total DESC, c.name COLLATE NOCASE`, monthKey);
}

export async function getExpenseSourceTotalsByMonth(monthKey: string): Promise<{ salary: number; amazon_pay: number }> {
  // Both category types debit the chosen source. Wallet remains global in walletRepository.
  monthSchema.parse(monthKey);
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ salary: number; amazon_pay: number }>(`SELECT
    COALESCE(ROUND(SUM(CASE WHEN payment_source = 'salary' THEN amount ELSE 0 END), 2), 0) AS salary,
    COALESCE(ROUND(SUM(CASE WHEN payment_source = 'amazon_pay' THEN amount ELSE 0 END), 2), 0) AS amazon_pay
    FROM expenses WHERE month_key = ?`, monthKey);
  return row ?? { salary: 0, amazon_pay: 0 };
}
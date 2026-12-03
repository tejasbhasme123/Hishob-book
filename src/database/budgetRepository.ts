import type { MonthlyBudget } from '../types';
import { amountSchema, monthSchema } from '../utils/validation';
import { getDatabase } from './database';

export async function getBudgetByMonth(monthKey: string): Promise<MonthlyBudget | null> {
  monthSchema.parse(monthKey);
  const db = await getDatabase();
  return db.getFirstAsync<MonthlyBudget>('SELECT * FROM monthly_budgets WHERE month_key = ?', monthKey);
}

export async function upsertMonthlyBudget(monthKey: string, salaryAmount: number): Promise<void> {
  monthSchema.parse(monthKey);
  amountSchema.parse(salaryAmount);
  const db = await getDatabase();
  const now = new Date().toISOString();
  await db.runAsync(`INSERT INTO monthly_budgets (month_key, salary_amount, created_at, updated_at)
    VALUES (?, ?, ?, ?) ON CONFLICT(month_key) DO UPDATE SET salary_amount = excluded.salary_amount, updated_at = excluded.updated_at`,
  monthKey, Math.round(salaryAmount * 100) / 100, now, now);
}

export async function getAllBudgets(): Promise<MonthlyBudget[]> {
  const db = await getDatabase();
  return db.getAllAsync<MonthlyBudget>('SELECT * FROM monthly_budgets ORDER BY month_key DESC');
}
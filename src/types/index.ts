export type CategoryType = 'expense' | 'investment';

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  is_default: number;
  created_at: string;
}

export interface MonthlyBudget {
  id: number;
  month_key: string;
  salary_amount: number;
  created_at: string;
  updated_at: string;
}

export type PaymentSource = 'salary' | 'amazon_pay';

export interface Expense {
  id: number;
  category_id: number;
  amount: number;
  payment_source: PaymentSource;
  expense_date: string;
  month_key: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseWithCategory extends Expense {
  category_name: string;
  category_type: CategoryType;
}

export interface CategoryExpenseTotal {
  category_id: number;
  category_name: string;
  category_type?: CategoryType;
  total: number;
}

export interface MonthlyOutflowTotals {
  expenses: number;
  investments: number;
  grand_total: number;
}

export interface ExpenseInput {
  category_id: number;
  amount: number;
  // Optional for compatibility with existing callers; repositories default to Salary.
  payment_source?: PaymentSource;
  expense_date: string;
  note?: string | null;
}
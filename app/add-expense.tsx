import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { getAllCategories } from '../src/database/categoryRepository';
import { addExpense } from '../src/database/expenseRepository';
import { useSelectedMonth } from '../src/hooks/SelectedMonth';
import { useFocusData } from '../src/hooks/useFocusData';
import { Screen, LoadState } from '../src/components/Screen';
import { MonthSelector } from '../src/components/MonthSelector';
import { ExpenseForm } from '../src/components/ExpenseForm';
import { EmptyState } from '../src/components/EmptyState';

export default function AddExpenseScreen() {
  const router = useRouter();
  const { selectedMonth, setSelectedMonth } = useSelectedMonth();
  const load = useCallback(() => getAllCategories(), [selectedMonth]);
  const { data, loading, error, reload } = useFocusData(load);
  return <Screen><MonthSelector /><LoadState loading={loading} error={error} onRetry={reload} />
    {data && (data.length ? <ExpenseForm key={selectedMonth} selectedMonth={selectedMonth} categories={data} onSubmit={async (input) => {
      await addExpense(input);
      setSelectedMonth(input.expense_date.slice(0, 7));
      router.replace('/expenses');
    }} /> : <EmptyState title="Create a category first" message="Every transaction needs a category." action="Manage categories" onAction={() => router.push('/categories')} />)}
  </Screen>;
}
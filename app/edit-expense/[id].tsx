import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getAllCategories } from '../../src/database/categoryRepository';
import { getExpenseById, updateExpense } from '../../src/database/expenseRepository';
import { useSelectedMonth } from '../../src/hooks/SelectedMonth';
import { useFocusData } from '../../src/hooks/useFocusData';
import { Screen, LoadState } from '../../src/components/Screen';
import { MonthSelector } from '../../src/components/MonthSelector';
import { ExpenseForm } from '../../src/components/ExpenseForm';
import { EmptyState } from '../../src/components/EmptyState';

export default function EditExpenseScreen() {
  const router = useRouter();
  const { id: parameter } = useLocalSearchParams<{ id: string | string[] }>();
  const idText = Array.isArray(parameter) ? parameter[0] : parameter;
  const id = idText && /^[1-9]\d*$/.test(idText) ? Number(idText) : NaN;
  const { selectedMonth, setSelectedMonth } = useSelectedMonth();
  const load = useCallback(async () => {
    if (!Number.isSafeInteger(id) || id <= 0) return { expense: null, categories: [] };
    const [expense, categories] = await Promise.all([getExpenseById(id), getAllCategories()]);
    return { expense, categories };
  }, [id, selectedMonth]);
  const { data, loading, error, reload } = useFocusData(load);
  return <Screen><MonthSelector /><LoadState loading={loading} error={error} onRetry={reload} />
    {data && (data.expense ? <ExpenseForm key={`${id}-${selectedMonth}`} selectedMonth={selectedMonth} categories={data.categories} initialValues={data.expense} submitLabel="Save changes" onSubmit={async (input) => {
      await updateExpense(id, input);
      setSelectedMonth(input.expense_date.slice(0, 7));
      router.replace('/expenses');
    }} /> : <EmptyState title="Transaction not found" message="This transaction may have been deleted, or the link is invalid." action="View transactions" onAction={() => router.replace('/expenses')} />)}
  </Screen>;
}
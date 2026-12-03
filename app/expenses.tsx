import { useCallback, useRef, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { deleteExpense, EXPENSE_PAGE_SIZE, getExpensesPageByMonth } from '../src/database/expenseRepository';
import type { ExpenseWithCategory } from '../src/types';
import { formatCurrency } from '../src/utils/currency';
import { confirmDeletion } from '../src/utils/dialogs';
import { useSelectedMonth } from '../src/hooks/SelectedMonth';
import { useFocusData } from '../src/hooks/useFocusData';
import { friendlyError } from '../src/hooks/errors';
import { useTheme } from '../src/theme';
import { Screen, LoadState } from '../src/components/Screen';
import { MonthSelector } from '../src/components/MonthSelector';
import { ExpenseListItem } from '../src/components/ExpenseListItem';
import { EmptyState } from '../src/components/EmptyState';
import { Button } from '../src/components/Button';

export default function ExpensesScreen() {
  const { colors, styles } = useTheme();
  const router = useRouter();
  const { selectedMonth } = useSelectedMonth();
  const [pagination, setPagination] = useState({ month: selectedMonth, page: 1 });
  // Reset during render so no loader can request the old page for a new month.
  if (pagination.month !== selectedMonth) setPagination({ month: selectedMonth, page: 1 });
  const page = pagination.month === selectedMonth ? pagination.page : 1;
  const list = useRef<FlatList<ExpenseWithCategory>>(null);
  const load = useCallback(() => getExpensesPageByMonth(selectedMonth, page), [selectedMonth, page]);
  const { data, loading, error, reload } = useFocusData(load);
  // Persist the repository's clamp after a delete/month move. Future focus loads
  // must not jump back to an obsolete requested page if new rows are added.
  if (data && data.page !== page) setPagination({ month: selectedMonth, page: data.page });
  const [deleting, setDeleting] = useState(false);
  const mutation = useRef(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const remove = async (expense: ExpenseWithCategory) => {
    if (mutation.current) return;
    mutation.current = true;
    setDeleting(true);
    setMutationError(null);
    try { await deleteExpense(expense.id); await reload(); }
    catch (cause) { setMutationError(friendlyError(cause, 'Could not delete this transaction. Please try again.')); }
    finally { mutation.current = false; setDeleting(false); }
  };
  function confirmDelete(expense: ExpenseWithCategory) {
    confirmDeletion('Delete transaction?', `${expense.category_name} · ${formatCurrency(expense.amount)}\nThis permanently deletes the transaction from this device.`, () => { void remove(expense); });
  }
  function changePage(next: number) {
    if (!data || loading || deleting || next < 1 || next > data.pageCount) return;
    list.current?.scrollToOffset({ offset: 0, animated: false });
    setPagination({ month: selectedMonth, page: next });
  }
  const controls = <View style={{ gap: 8 }}>
    {data && <Text accessibilityLiveRegion="polite" style={styles.muted}>
      {data.total === 0 ? '0 transactions' : `${(data.page - 1) * EXPENSE_PAGE_SIZE + 1}–${Math.min(data.page * EXPENSE_PAGE_SIZE, data.total)} of ${data.total}`}
      {` · Page ${data.page} of ${data.pageCount}`}
    </Text>}
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      <Button title="Previous" accessibilityLabel="Previous page of transactions" variant="secondary" disabled={loading || deleting || !data || data.page <= 1} onPress={() => changePage((data?.page ?? 1) - 1)} />
      <Button title="Next" accessibilityLabel="Next page of transactions" variant="secondary" disabled={loading || deleting || !data || data.page >= data.pageCount} onPress={() => changePage((data?.page ?? 1) + 1)} />
    </View>
  </View>;
  return <Screen scroll={false}>
    <FlatList ref={list} data={data?.items ?? []} keyExtractor={(item) => String(item.id)} contentContainerStyle={{ padding: 20, paddingBottom: 32, flexGrow: 1 }} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={colors.green} colors={[colors.green]} progressBackgroundColor={colors.card} />}
      ListHeaderComponent={<View style={{ gap: 18, marginBottom: 18 }}><MonthSelector /><Button title="+ Add transaction" onPress={() => router.push('/add-expense')} />
        <LoadState loading={loading} error={error} onRetry={reload} />
        {mutationError && <Text accessibilityRole="alert" style={styles.error}>{mutationError}</Text>}
        {controls}
      </View>}
      ListFooterComponent={data && data.total > 0 ? <View style={{ marginTop: 18 }}>{controls}</View> : undefined}
      ListEmptyComponent={!loading && !error ? <EmptyState title="No transactions this month" message="Add a transaction to start your ledger." action="Add transaction" onAction={() => router.push('/add-expense')} /> : undefined}
      renderItem={({ item }) => <ExpenseListItem expense={item} compact disabled={deleting} onEdit={() => router.push({ pathname: '/edit-expense/[id]', params: { id: String(item.id) } })} onDelete={() => confirmDelete(item)} />} />
  </Screen>;
}
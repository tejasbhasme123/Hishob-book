import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getBudgetByMonth } from '../src/database/budgetRepository';
import { getExpensesByMonth, getMonthlyOutflowTotals, getExpenseSourceTotalsByMonth } from '../src/database/expenseRepository';
import { getAmazonPayBalance } from '../src/database/walletRepository';
import { useSelectedMonth } from '../src/hooks/SelectedMonth';
import { useFocusData } from '../src/hooks/useFocusData';
import { calculateRemainingBalance, calculateExpensePercentage } from '../src/utils/calculations';
import { formatCurrency } from '../src/utils/currency';
import { useTheme } from '../src/theme';
import { Screen, LoadState } from '../src/components/Screen';
import { MonthSelector } from '../src/components/MonthSelector';
import { SummaryCard } from '../src/components/SummaryCard';
import { EmptyState } from '../src/components/EmptyState';
import { ExpenseListItem } from '../src/components/ExpenseListItem';
import { Button } from '../src/components/Button';

export default function Dashboard() {
  const { colors, styles } = useTheme();
  const router = useRouter();
  const { selectedMonth } = useSelectedMonth();
  const load = useCallback(async () => {
    const [budget, total, expenses, sources, wallet] = await Promise.all([getBudgetByMonth(selectedMonth), getMonthlyOutflowTotals(selectedMonth), getExpensesByMonth(selectedMonth), getExpenseSourceTotalsByMonth(selectedMonth), getAmazonPayBalance()]);
    return { budget, total, expenses, sources, wallet };
  }, [selectedMonth]);
  const { data, loading, error, reload } = useFocusData(load);
  const remaining = data?.budget ? calculateRemainingBalance(data.budget.salary_amount, data.sources.salary) : 0;
  return <Screen onRefresh={reload} refreshing={loading}>
    <View><Text style={styles.title}>A little clarity, every day.</Text><Text style={styles.muted}>A private monthly view of your money.</Text></View>
    <MonthSelector />
    <Button title="+ Add transaction" onPress={() => router.push('/add-expense')} />
    <View style={styles.row}>
      <Button title="Set budget" variant="secondary" onPress={() => router.push('/monthly-budget')} />
      <Button title="Manage Amazon Pay" variant="secondary" onPress={() => router.push('/amazon-pay')} />
      <Button title="All transactions" variant="secondary" onPress={() => router.push('/expenses')} />
      <Button title="Categories" variant="secondary" onPress={() => router.push('/categories')} />
      <Button title="Reports" variant="secondary" onPress={() => router.push('/reports')} />
    </View>
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data && <>
      <SummaryCard title="Salary remaining · selected month" amount={data.budget ? remaining : null} emphasized
        subheader={data.budget ? `Monthly salary: ${formatCurrency(data.budget.salary_amount)}` : 'Set a monthly salary / budget to see your remaining balance'}
        hint={data.budget ? `${calculateExpensePercentage(data.sources.salary, data.budget.salary_amount).toFixed(1)}% used · Salary expenses + investments` : 'Transactions can still be recorded without a budget'}>
        <Text style={[styles.muted, { color: colors.emphasisMuted }]}>Salary outflow: {formatCurrency(data.sources.salary)}</Text>
      </SummaryCard>
      {data.budget && remaining < 0 && <Text accessibilityRole="alert" style={styles.error}>You've exceeded this month's salary budget. Review your transactions or update your budget.</Text>}
      <SummaryCard title="Amazon Pay balance · carries across months" amount={data.wallet.remaining} emphasized hint="Current balance across all dates, not a monthly budget" />
      {data.wallet.remaining < 0 && <Text accessibilityRole="alert" style={styles.error}>Amazon Pay is below zero. Add money or correct the balance in Manage Amazon Pay.</Text>}
      <SummaryCard title="Total outflow · selected month" amount={data.total.grand_total} hint="Expenses + investments · Salary and Amazon Pay">
        <View style={[styles.row, { justifyContent: 'space-between' }]}><Text style={styles.text}>Expenses</Text><Text style={styles.text}>{formatCurrency(data.total.expenses)}</Text></View>
        <View style={[styles.row, { justifyContent: 'space-between' }]}><Text style={styles.text}>Investments</Text><Text style={styles.text}>{formatCurrency(data.total.investments)}</Text></View>
      </SummaryCard>
      <Text style={styles.muted}>Amazon Pay outflow · selected month: {formatCurrency(data.sources.amazon_pay)}</Text>
      <Text style={styles.heading}>Recent transactions</Text>
      {data.expenses.length === 0 ? <EmptyState title="A fresh page" message="No transactions for this month yet." action="Add your first transaction" onAction={() => router.push('/add-expense')} /> : data.expenses.slice(0, 5).map((expense) =>
        <ExpenseListItem key={expense.id} expense={expense} onEdit={() => router.push({ pathname: '/edit-expense/[id]', params: { id: String(expense.id) } })} />)}
    </>}
    <Text style={styles.muted}>Stored only on this device. No accounts. No cloud.</Text>
  </Screen>;
}
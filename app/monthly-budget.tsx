import { useCallback, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { getBudgetByMonth, upsertMonthlyBudget } from '../src/database/budgetRepository';
import { amountTextSchema } from '../src/utils/validation';
import { getMonthLabel } from '../src/utils/date';
import { useSelectedMonth } from '../src/hooks/SelectedMonth';
import { useFocusData } from '../src/hooks/useFocusData';
import { friendlyError } from '../src/hooks/errors';
import { useTheme } from '../src/theme';
import { Screen, LoadState } from '../src/components/Screen';
import { MonthSelector } from '../src/components/MonthSelector';
import { Button } from '../src/components/Button';

const budgetFormSchema = z.object({ amount: amountTextSchema });
type BudgetValues = z.infer<typeof budgetFormSchema>;

function BudgetForm({ month, initialAmount, onSaved }: { month: string; initialAmount?: number; onSaved: (month: string) => void }) {
  const { colors, styles, mode } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<BudgetValues>({
    resolver: zodResolver(budgetFormSchema), defaultValues: { amount: initialAmount?.toFixed(2) ?? '' },
  });
  const save = handleSubmit(async (values) => {
    setError(null);
    try { await upsertMonthlyBudget(month, Number(values.amount)); onSaved(month); }
    catch (cause) { setError(friendlyError(cause, 'Could not save your budget. Please try again.')); }
  });
  return <View style={styles.card}>
    <Text style={styles.heading}>{initialAmount ? 'Update your budget' : 'Set your monthly budget'}</Text>
    <Text style={styles.muted}>Salary or spending budget for {getMonthLabel(month)}. Only Salary expenses reduce this budget. This does not affect any other month or your Amazon Pay wallet.</Text>
    <Text style={styles.label}>Monthly salary / budget (Rs.)</Text>
    <Controller control={control} name="amount" render={({ field }) => <TextInput keyboardAppearance={mode} style={styles.input} accessibilityLabel="Monthly salary or budget in rupees" keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.muted} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} editable={!isSubmitting} />} />
    <Text style={styles.muted}>Enter a positive amount with at most two decimal places.</Text>
    {errors.amount && <Text accessibilityRole="alert" style={styles.error}>{errors.amount.message}</Text>}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button title={isSubmitting ? 'Saving…' : 'Save monthly budget'} disabled={isSubmitting} onPress={() => { void save(); }} />
  </View>;
}

export default function MonthlyBudgetScreen() {
  const { styles } = useTheme();
  const { selectedMonth } = useSelectedMonth();
  const [savedMonth, setSavedMonth] = useState<string | null>(null);
  const load = useCallback(async () => ({ month: selectedMonth, budget: await getBudgetByMonth(selectedMonth) }), [selectedMonth]);
  const { data, loading, error, reload } = useFocusData(load);
  return <Screen><MonthSelector /><LoadState loading={loading} error={error} onRetry={reload} />
    {savedMonth === selectedMonth && <Text accessibilityLiveRegion="polite" style={styles.text}>Budget saved for {getMonthLabel(savedMonth)}.</Text>}
    {data && <BudgetForm key={data.month} month={data.month} initialAmount={data.budget?.salary_amount} onSaved={(month) => { setSavedMonth(month); void reload(); }} />}
  </Screen>;
}
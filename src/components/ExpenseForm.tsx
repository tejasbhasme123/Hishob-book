import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import type { Category, ExpenseInput } from '../types';
import { createExpenseFormSchema, type ExpenseFormValues } from '../utils/validation';
import { getMonthLabel } from '../utils/date';
import { createExpenseFormValues, toExpenseInput } from '../hooks/expenseFormValues';
import { friendlyError } from '../hooks/errors';
import { useTheme } from '../theme';
import { ThemedPicker } from './ThemedPicker';
import { CategoryPicker } from './CategoryPicker';
import { Button } from './Button';
import { DatePicker } from './DatePicker';

export function ExpenseForm({ categories, selectedMonth, initialValues, onSubmit, submitLabel = 'Save transaction' }: {
  categories: Category[]; selectedMonth: string; initialValues?: ExpenseInput;
  onSubmit: (input: ExpenseInput) => Promise<void>; submitLabel?: string;
}) {
  const { colors, styles, mode } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const restrictToMonth = initialValues ? undefined : selectedMonth;
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<ExpenseFormValues>({
    resolver: zodResolver(createExpenseFormSchema(restrictToMonth)),
    defaultValues: createExpenseFormValues(selectedMonth, initialValues),
  });
  const save = handleSubmit(async (values) => {
    setError(null);
    try {
      await onSubmit(toExpenseInput(values));
    } catch (cause) { setError(friendlyError(cause, 'Could not save this transaction. Please try again.')); }
  });
  return <View style={styles.card}>
    <Text style={styles.label}>Pay from</Text>
    <Controller control={control} name="payment_source" render={({ field }) => <ThemedPicker accessibilityLabel="Transaction payment source" enabled={!isSubmitting} selectedValue={field.value} onValueChange={field.onChange}>
      <Picker.Item label="Salary · monthly budget" value="salary" />
      <Picker.Item label="Amazon Pay · carries across months" value="amazon_pay" />
    </ThemedPicker>} />
    {errors.payment_source && <Text accessibilityRole="alert" style={styles.error}>{errors.payment_source.message}</Text>}
    <Text style={styles.muted}>Only the chosen balance is deducted. Amazon Pay is manual local tracking, not linked to Amazon. A negative balance is allowed and shown as a warning.</Text>
    <Text style={styles.label}>Category</Text>
    <Controller control={control} name="category_id" render={({ field }) => <CategoryPicker categories={categories} value={field.value} onChange={field.onChange} disabled={isSubmitting} />} />
    {errors.category_id && <Text accessibilityRole="alert" style={styles.error}>{errors.category_id.message}</Text>}
    <Text style={styles.label}>Amount (Rs.)</Text>
    <Controller control={control} name="amount" render={({ field }) => <TextInput keyboardAppearance={mode} accessibilityLabel="Transaction amount in rupees" style={styles.input} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.muted} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} editable={!isSubmitting} />} />
    {errors.amount && <Text accessibilityRole="alert" style={styles.error}>{errors.amount.message}</Text>}
    <Text style={styles.label}>Transaction date (YYYY-MM-DD)</Text>
    <Controller control={control} name="expense_date" render={({ field }) => <DatePicker value={field.value} onChange={field.onChange} onBlur={field.onBlur} restrictToMonth={restrictToMonth} disabled={isSubmitting} />} />
    {errors.expense_date && <Text accessibilityRole="alert" style={styles.error}>{errors.expense_date.message}</Text>}
    <Text style={styles.muted}>{restrictToMonth ? `Tap the date to choose a day in ${getMonthLabel(restrictToMonth)}. To add in another month, change the month above first.` : 'Tap the date to choose a day. Calendar arrows let you move this transaction to another month; saving switches the ledger to that month.'}</Text>
    <Text style={styles.label}>Note (optional)</Text>
    <Controller control={control} name="note" render={({ field }) => <TextInput keyboardAppearance={mode} accessibilityLabel="Transaction note, optional" style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]} multiline placeholder="What was this for?" placeholderTextColor={colors.muted} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} maxLength={500} editable={!isSubmitting} />} />
    {errors.note && <Text accessibilityRole="alert" style={styles.error}>{errors.note.message}</Text>}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    <Button title={isSubmitting ? 'Saving…' : submitLabel} disabled={isSubmitting || categories.length === 0} onPress={() => { void save(); }} />
  </View>;
}
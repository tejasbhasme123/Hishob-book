import { useCallback, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Picker } from '@react-native-picker/picker';
import { addCategory, categoryHasExpenses, deleteCategory, getAllCategories, updateCategory } from '../src/database/categoryRepository';
import type { Category, CategoryType } from '../src/types';
import { categoryNameSchema, categoryTypeSchema } from '../src/utils/validation';
import { confirmDeletion, showMessage } from '../src/utils/dialogs';
import { useSelectedMonth } from '../src/hooks/SelectedMonth';
import { useFocusData } from '../src/hooks/useFocusData';
import { friendlyError } from '../src/hooks/errors';
import { useTheme } from '../src/theme';
import { Screen, LoadState } from '../src/components/Screen';
import { MonthSelector } from '../src/components/MonthSelector';
import { EmptyState } from '../src/components/EmptyState';
import { Button } from '../src/components/Button';
import { ThemedPicker } from '../src/components/ThemedPicker';

const categoryFormSchema = z.object({ name: categoryNameSchema, type: categoryTypeSchema });
type CategoryValues = z.infer<typeof categoryFormSchema>;

function CategoryForm({ editing, onSave, onCancel, disabled }: { editing: Category | null; onSave: (name: string, type: CategoryType, confirmed: boolean) => Promise<void>; onCancel: () => void; disabled: boolean }) {
  const { colors, styles, mode } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<CategoryValues | null>(null);
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<CategoryValues>({
    resolver: zodResolver(categoryFormSchema), defaultValues: { name: editing?.name ?? '', type: editing?.type ?? 'expense' },
  });
  const save = handleSubmit(async (values) => {
    setError(null);
    try {
      if (editing && editing.type !== values.type) {
        setPending(values);
        return;
      }
      await onSave(values.name, values.type, false);
    }
    catch (cause) { setError(friendlyError(cause, 'Could not save this category. Please try again.')); }
  });
  const confirm = handleSubmit(async () => {
    if (!pending) return;
    setError(null);
    try { await onSave(pending.name, pending.type, true); }
    catch (cause) { setError(friendlyError(cause, 'Could not save this category. Please try again.')); }
  });
  return <View style={styles.card}>
    <Text style={styles.heading}>{editing ? `Edit ${editing.name}` : 'Add a custom category'}</Text>
    <Text style={styles.label}>Category name</Text>
    <Controller control={control} name="name" render={({ field }) => <TextInput keyboardAppearance={mode} accessibilityLabel="Category name" style={styles.input} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} placeholder="e.g. Coffee, SIP or shares" placeholderTextColor={colors.muted} maxLength={60} editable={!isSubmitting && !disabled && !pending} autoCapitalize="words" />} />
    {errors.name && <Text accessibilityRole="alert" style={styles.error}>{errors.name.message}</Text>}
    <Text style={styles.label}>Category type</Text>
    <Controller control={control} name="type" render={({ field }) => <ThemedPicker accessibilityLabel="Category type" enabled={!isSubmitting && !disabled && !pending} selectedValue={field.value} onValueChange={field.onChange}>
      <Picker.Item label="Expense" value="expense" /><Picker.Item label="Investment" value="investment" />
    </ThemedPicker>} />
    {errors.type && <Text accessibilityRole="alert" style={styles.error}>{errors.type.message}</Text>}
    <Text style={styles.muted}>Both types reduce the transaction's chosen payment source. Investment examples: SIP or shares.</Text>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {pending ? <>
      <Text accessibilityRole="alert" style={styles.error}>Change “{editing?.name}” from {editing?.type === 'investment' ? 'Investment' : 'Expense'} to {pending.type === 'investment' ? 'Investment' : 'Expense'}? All past transactions in this category across every month will be reclassified. Expense and investment reports will change; amounts and payment-source balances will not change.</Text>
      <Button title="Confirm reclassification and save" disabled={isSubmitting || disabled} onPress={() => { void confirm(); }} />
      <Button title="Cancel type change" variant="secondary" disabled={isSubmitting || disabled} onPress={() => setPending(null)} />
    </> : <Button title={isSubmitting ? 'Saving…' : editing ? 'Save category' : 'Add category'} disabled={isSubmitting || disabled} onPress={() => { void save(); }} />}
    {editing && <Button title="Cancel editing" variant="secondary" onPress={onCancel} disabled={isSubmitting || disabled} />}
  </View>;
}

export default function CategoriesScreen() {
  const { styles } = useTheme();
  const { selectedMonth } = useSelectedMonth();
  const load = useCallback(() => getAllCategories(), [selectedMonth]);
  const { data, loading, error, reload } = useFocusData(load);
  const [editing, setEditing] = useState<Category | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  function clearForm() { setEditing(null); setFormVersion((value) => value + 1); }
  async function saveCategory(name: string, type: CategoryType, confirmed: boolean) {
    if (lock.current) throw new Error('Another change is in progress.');
    lock.current = true;
    setBusy(true);
    setNotice(null);
    setMutationError(null);
    try {
      if (editing) {
        await updateCategory(editing.id, name, type, confirmed);
      } else { await addCategory(name, type); }
      clearForm();
      setNotice('Category saved.');
      await reload();
    } finally { lock.current = false; setBusy(false); }
  }
  async function removeCategory(category: Category) {
    if (lock.current || category.is_default) return;
    lock.current = true;
    setBusy(true);
    setMutationError(null);
    setNotice(null);
    try {
      await deleteCategory(category.id);
      if (editing?.id === category.id) clearForm();
      setNotice('Category deleted.');
      await reload();
    } catch (cause) { setMutationError(friendlyError(cause, 'Could not delete this category. Please try again.')); }
    finally { lock.current = false; setBusy(false); }
  }
  async function requestDelete(category: Category) {
    if (category.is_default || lock.current) return;
    lock.current = true;
    setBusy(true);
    setMutationError(null);
    try {
      if (await categoryHasExpenses(category.id)) {
        showMessage('Category in use', 'This category has linked transactions and cannot be deleted. Reassign or delete those transactions first.');
      } else {
        confirmDeletion('Delete category?', `Permanently delete “${category.name}” from this device?`, () => { void removeCategory(category); });
      }
    } catch (cause) { setMutationError(friendlyError(cause, 'Could not check this category. Please try again.')); }
    finally { lock.current = false; setBusy(false); }
  }
  return <Screen onRefresh={reload} refreshing={loading}>
    <Text style={styles.title}>Make it your own.</Text><Text style={styles.muted}>Categories are shared across all months. Edit the name and type of any category, including built-ins. Built-ins cannot be deleted; custom categories can be deleted only when unused. Type changes reclassify past transactions after confirmation.</Text>
    <MonthSelector /><LoadState loading={loading} error={error} onRetry={reload} />
    {mutationError && <Text accessibilityRole="alert" style={styles.error}>{mutationError}</Text>}
    {notice && <Text accessibilityLiveRegion="polite" style={styles.text}>{notice}</Text>}
    {data && <>
      <CategoryForm key={`${editing?.id ?? 'new'}-${formVersion}`} editing={editing} onSave={saveCategory} onCancel={clearForm} disabled={busy} />
      <Text style={styles.heading}>Your categories</Text>
      {!data.length && <EmptyState title="No categories" message="Add a custom category above to get started." />}
      {data.map((category) => <View key={category.id} style={styles.card}>
        <Text style={styles.heading}>{category.name}</Text><Text style={styles.muted}>{category.type === 'investment' ? 'Investment' : 'Expense'} · {category.is_default ? 'Built-in · deletion protected' : 'Custom category'}</Text>
        <View style={styles.row}>
          <Button title="Edit" variant="secondary" disabled={busy} accessibilityLabel={`Edit category ${category.name}`} onPress={() => { setEditing(category); setMutationError(null); setNotice(null); }} />
          {!category.is_default && <Button title="Delete" variant="danger" disabled={busy} accessibilityLabel={`Delete category ${category.name}`} onPress={() => { void requestDelete(category); }} />}
        </View>
      </View>)}
    </>}
  </Screen>;
}
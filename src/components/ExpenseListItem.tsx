import { Pressable, Text, View } from 'react-native';
import type { ExpenseWithCategory } from '../types';
import { formatDate } from '../utils/date';
import { useTheme } from '../theme';
import { CurrencyText } from './CurrencyText';
import { Button } from './Button';

export function ExpenseListItem({ expense, onEdit, onDelete, disabled = false, compact = false }: { expense: ExpenseWithCategory; onEdit: () => void; onDelete?: () => void; disabled?: boolean; compact?: boolean }) {
  const { colors, styles } = useTheme();
  if (compact) return <View style={{ paddingVertical: 10, gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
      <Text numberOfLines={2} style={[styles.text, { flex: 1, fontWeight: '700' }]}>{expense.category_name}</Text>
      <CurrencyText amount={expense.amount} />
    </View>
    <Text style={styles.muted}>{formatDate(expense.expense_date)} · {expense.category_type === 'investment' ? 'Investment' : 'Expense'} · {expense.payment_source === 'amazon_pay' ? 'Amazon Pay' : 'Salary'}</Text>
    {!!expense.note && <Text numberOfLines={2} style={styles.text}>{expense.note}</Text>}
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
      {(['Edit', ...(onDelete ? ['Delete'] : [])] as const).map((action) => <Pressable key={action} accessibilityRole="button"
        accessibilityLabel={`${action} ${expense.category_name} transaction from ${formatDate(expense.expense_date)}`}
        accessibilityState={{ disabled }} disabled={disabled} onPress={action === 'Edit' ? onEdit : onDelete}
        style={({ pressed }) => ({ minWidth: 44, minHeight: 44, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
        <Text style={{ color: action === 'Edit' ? colors.green : colors.danger, fontSize: 14, fontWeight: '700' }}>{action}</Text>
      </Pressable>)}
    </View>
  </View>;
  return <View style={styles.card}>
    <View style={[styles.row, { justifyContent: 'space-between' }]}><Text style={[styles.heading, { flexShrink: 1 }]}>{expense.category_name}</Text><CurrencyText amount={expense.amount} /></View>
    <Text style={styles.muted}>{formatDate(expense.expense_date)} · {expense.category_type === 'investment' ? 'Investment' : 'Expense'} · {expense.payment_source === 'amazon_pay' ? 'Amazon Pay' : 'Salary'}</Text>
    {!!expense.note && <Text style={styles.text}>{expense.note}</Text>}
    <View style={styles.row}>
      <Button title="Edit" variant="secondary" disabled={disabled} accessibilityLabel={`Edit ${expense.category_name} transaction from ${formatDate(expense.expense_date)}`} onPress={onEdit} />
      {onDelete && <Button title="Delete" variant="danger" disabled={disabled} accessibilityLabel={`Delete ${expense.category_name} transaction from ${formatDate(expense.expense_date)}`} onPress={onDelete} />}
    </View>
  </View>;
}
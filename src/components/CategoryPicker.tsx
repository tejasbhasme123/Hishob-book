import { Picker } from '@react-native-picker/picker';
import { View } from 'react-native';
import type { Category } from '../types';
import { useTheme } from '../theme';
import { ThemedPicker } from './ThemedPicker';

export function CategoryPicker({ categories, value, onChange, disabled = false }: { categories: Category[]; value: number; onChange: (id: number) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.card, overflow: 'hidden' }}>
    <ThemedPicker accessibilityLabel="Transaction category" enabled={!disabled} selectedValue={value} onValueChange={(id) => onChange(Number(id))}>
      <Picker.Item label="Select a category…" value={0} />
      {categories.map((category) => <Picker.Item key={category.id} label={`${category.name} · ${category.type === 'investment' ? 'Investment' : 'Expense'}`} value={category.id} />)}
    </ThemedPicker>
  </View>;
}
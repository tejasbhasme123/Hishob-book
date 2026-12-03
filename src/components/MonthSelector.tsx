import { View, Text } from 'react-native';
import { useSelectedMonth } from '../hooks/SelectedMonth';
import { getCurrentMonthKey, getMonthLabel, shiftMonth } from '../utils/date';
import { useTheme } from '../theme';
import { Button } from './Button';

export function MonthSelector() {
  const { styles } = useTheme();
  const { selectedMonth, setSelectedMonth } = useSelectedMonth();
  const previous = shiftMonth(selectedMonth, -1);
  const next = shiftMonth(selectedMonth, 1);
  return <View style={[styles.card, { padding: 12 }]}>
    <View style={[styles.row, { flexWrap: 'nowrap' }]}>
      <Button title="‹" accessibilityLabel="Previous month" variant="secondary" disabled={previous === selectedMonth} onPress={() => setSelectedMonth(previous)} />
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.label, { flex: 1, textAlign: 'center', marginBottom: 0 }]}>{getMonthLabel(selectedMonth)}</Text>
      <Button title="›" accessibilityLabel="Next month" variant="secondary" disabled={next === selectedMonth} onPress={() => setSelectedMonth(next)} />
    </View>
    {selectedMonth !== getCurrentMonthKey() && <Button title="Back to this month" variant="secondary" onPress={() => setSelectedMonth(getCurrentMonthKey())} />}
  </View>;
}
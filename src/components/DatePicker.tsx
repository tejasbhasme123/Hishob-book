import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDate, getCalendarDays, getMonthLabel, shiftMonth } from '../utils/date';
import { useTheme } from '../theme';
import { Button } from './Button';

type Props = {
  value: string;
  onChange: (date: string) => void;
  onBlur: () => void;
  restrictToMonth?: string;
  disabled?: boolean;
};

export function DatePicker({ value, onChange, onBlur, restrictToMonth, disabled = false }: Props) {
  const { colors, styles } = useTheme();
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(value.slice(0, 7));
  const month = restrictToMonth ?? visibleMonth;
  const dayRef = useRef<ComponentRef<typeof Pressable>>(null);
  const close = () => { setOpen(false); onBlur(); };
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Transaction date, ${formatDate(value)}, ${value}`}
      accessibilityHint="Opens a calendar. Choose a day to set the transaction date."
      accessibilityState={{ disabled, expanded: open }} disabled={disabled}
      onPress={() => { setVisibleMonth(restrictToMonth ?? value.slice(0, 7)); setOpen(true); }}
      style={[styles.input, { justifyContent: 'center', opacity: disabled ? 0.5 : 1 }]}>
      <Text style={styles.text}>{formatDate(value)} · {value}</Text>
    </Pressable>
    {open && <Modal transparent animationType="fade" visible onRequestClose={close} onShow={() => dayRef.current?.focus()}>
      <View style={local.overlay} {...(Platform.OS === 'web' ? {
        onKeyDown: (event: { nativeEvent: { key: string }; stopPropagation: () => void }) => {
          if (event.nativeEvent.key === 'Escape') { event.stopPropagation(); close(); }
        },
      } : {})}>
        <ScrollView style={local.scroll} contentContainerStyle={local.scrollContent} keyboardShouldPersistTaps="handled">
          <View role="dialog" accessibilityLabel="Choose transaction date" accessibilityViewIsModal aria-modal style={[local.calendar, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text accessibilityRole="header" style={styles.heading}>Choose transaction date</Text>
            <View style={local.header}>
              {!restrictToMonth && <Button title="‹" accessibilityLabel="Previous calendar month" variant="secondary" disabled={shiftMonth(month, -1) === month} onPress={() => setVisibleMonth(shiftMonth(month, -1))} />}
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.label, local.month]}>{getMonthLabel(month)}</Text>
              {!restrictToMonth && <Button title="›" accessibilityLabel="Next calendar month" variant="secondary" disabled={shiftMonth(month, 1) === month} onPress={() => setVisibleMonth(shiftMonth(month, 1))} />}
            </View>
            <Text style={styles.muted}>{restrictToMonth ? 'Choose a day in the selected month.' : 'Use the arrows to change month, then choose a day.'}</Text>
            <View style={local.grid}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <View key={day} style={local.weekday}><Text style={styles.muted}>{day}</Text></View>)}
              {getCalendarDays(month).map((date, index) => date ? <Pressable key={date}
                ref={date === value || (value.slice(0, 7) !== month && date.endsWith('-01')) ? dayRef : undefined}
                accessibilityRole="button" accessibilityLabel={`Choose ${formatDate(date)}`} accessibilityState={{ selected: date === value }}
                onPress={() => { onChange(date); close(); }}
                style={({ pressed }) => [local.day, { backgroundColor: date === value ? colors.green : pressed ? colors.greenSoft : colors.card, borderColor: date === value ? colors.green : colors.border }]}>
                <Text style={{ color: date === value ? colors.onPrimary : colors.text, fontSize: 16 }}>{Number(date.slice(8))}</Text>
              </Pressable> : <View key={`blank-${index}`} style={local.blank} />)}
            </View>
            <Button title="Cancel" variant="secondary" onPress={close} />
          </View>
        </ScrollView>
      </View>
    </Modal>}
  </>;
}

const local = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 8 },
  calendar: { width: '100%', maxWidth: 400, padding: 8, gap: 12, borderWidth: 1, borderRadius: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  month: { flex: 1, textAlign: 'center', marginBottom: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.285714%', alignItems: 'center', paddingVertical: 6 },
  day: { width: '14.285714%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 8 },
  blank: { width: '14.285714%', minHeight: 44 },
});
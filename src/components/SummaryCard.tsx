import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../theme';
import { CurrencyText } from './CurrencyText';

export function SummaryCard({ title, amount, subheader, children, hint, emphasized = false }: { title: string; amount: number | null; subheader?: string; children?: ReactNode; hint?: string; emphasized?: boolean }) {
  const { colors, styles } = useTheme();
  return <View style={[styles.card, emphasized && { backgroundColor: colors.emphasis, borderColor: colors.border }]}>
    <Text style={[styles.label, emphasized && { color: colors.emphasisMuted }]}>{title}</Text>
    {amount === null ? <Text style={[styles.heading, emphasized && { color: colors.onEmphasis }]}>Not set</Text> : <CurrencyText amount={amount} style={{ fontSize: 30, lineHeight: 38, color: amount < 0 ? (emphasized ? colors.emphasisDanger : colors.danger) : emphasized ? colors.onEmphasis : colors.text }} />}
    {subheader && <Text style={[styles.muted, emphasized && { color: colors.emphasisMuted }]}>{subheader}</Text>}
    {children}
    {hint && <Text style={[styles.muted, emphasized && { color: colors.emphasisMuted }]}>{hint}</Text>}
  </View>;
}
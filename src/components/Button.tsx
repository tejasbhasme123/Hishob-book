import { Pressable, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme';

type Props = { title: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'secondary' | 'danger'; accessibilityLabel?: string };
export function Button({ title, onPress, disabled, variant = 'primary', accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const background = variant === 'primary' ? colors.green : variant === 'danger' ? colors.dangerSoft : colors.greenSoft;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled: !!disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [local.button, { backgroundColor: background, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}>
    <Text style={[local.text, { color: variant === 'primary' ? colors.onPrimary : variant === 'danger' ? colors.danger : colors.green }]}>{title}</Text>
  </Pressable>;
}
const local = StyleSheet.create({ button: { minHeight: 48, minWidth: 44, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' }, text: { fontSize: 15, fontWeight: '700', textAlign: 'center' } });
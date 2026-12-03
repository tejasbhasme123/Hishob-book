import { Text, type TextProps } from 'react-native';
import { formatCurrency } from '../utils/currency';
import { useTheme } from '../theme';

export function CurrencyText({ amount, style, ...props }: TextProps & { amount: number }) {
  const { styles } = useTheme();
  return <Text {...props} style={[styles.text, { fontWeight: '700' }, style]}>{formatCurrency(amount)}</Text>;
}
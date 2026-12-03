import { Text, View } from 'react-native';
import { useTheme } from '../theme';
import { Button } from './Button';

export function EmptyState({ title, message, action, onAction }: { title: string; message: string; action?: string; onAction?: () => void }) {
  const { styles } = useTheme();
  return <View style={styles.card}><Text style={styles.heading}>{title}</Text><Text style={styles.muted}>{message}</Text>
    {action && onAction && <Button title={action} onPress={onAction} />}
  </View>;
}
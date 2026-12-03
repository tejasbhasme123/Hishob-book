import { Alert, Platform } from 'react-native';

export function showMessage(title: string, message: string): void {
  if (Platform.OS === 'web') globalThis.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}

export function confirmDeletion(title: string, message: string, onConfirm: () => void): void {
  if (Platform.OS === 'web') {
    // Defer until the caller releases its mutation lock, matching native Alert.
    if (globalThis.confirm(`${title}\n\n${message}`)) setTimeout(onConfirm, 0);
  } else {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onConfirm },
    ]);
  }
}
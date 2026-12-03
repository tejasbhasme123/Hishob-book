import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, ActivityIndicator, Text, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useTheme } from '../theme';
import { Button } from './Button';

export function Screen({ children, scroll = true, onRefresh, refreshing = false }: PropsWithChildren<{ scroll?: boolean; onRefresh?: () => void; refreshing?: boolean }>) {
  const { colors, styles } = useTheme();
  const headerHeight = useHeaderHeight();
  return <SafeAreaView style={styles.screen} edges={['left', 'right', 'bottom']}>
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={headerHeight}>
      {scroll ? <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} colors={[colors.green]} progressBackgroundColor={colors.card} /> : undefined}>
        {children}
      </ScrollView> : children}
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function LoadState({ loading, error, onRetry }: { loading: boolean; error: string | null; onRetry: () => void }) {
  const { colors, styles } = useTheme();
  if (loading) return <View style={styles.card}><ActivityIndicator color={colors.green} accessibilityLabel="Loading local data" /><Text style={styles.muted}>Loading your ledger…</Text></View>;
  if (error) return <View style={styles.card}><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Button title="Retry" onPress={onRetry} /></View>;
  return null;
}
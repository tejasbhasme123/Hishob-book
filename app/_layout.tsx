import { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Stack, ThemeProvider as NavigationThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initializeDatabase } from '../src/database/database';
import { SelectedMonthProvider } from '../src/hooks/SelectedMonth';
import { friendlyError } from '../src/hooks/errors';
import { ThemeProvider, useTheme } from '../src/theme';
import { Button } from '../src/components/Button';
import { ThemeControl } from '../src/components/ThemeControl';

export default function RootLayout() {
  return <ThemeProvider><LedgerLayout /></ThemeProvider>;
}

function LedgerLayout() {
  const { colors, styles, mode } = useTheme();
  const baseTheme = mode === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = { ...baseTheme, colors: { ...baseTheme.colors, primary: colors.green, background: colors.background, card: colors.card, text: colors.text, border: colors.border, notification: colors.danger } };
  useEffect(() => {
    if (Platform.OS !== 'web') void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {
      // Cosmetic root-view update only; safe-area and navigation colors still apply.
    });
  }, [colors.background]);
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    // Theme browser-native controls and the page behind safe areas/overscroll.
    const root = document.documentElement;
    const previous = { colorScheme: root.style.colorScheme, backgroundColor: root.style.backgroundColor, body: document.body.style.backgroundColor };
    root.style.colorScheme = mode;
    root.style.backgroundColor = colors.background;
    document.body.style.backgroundColor = colors.background;
    return () => {
      root.style.colorScheme = previous.colorScheme;
      root.style.backgroundColor = previous.backgroundColor;
      document.body.style.backgroundColor = previous.body;
    };
  }, [colors.background, mode]);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ ready: boolean; error: string | null }>({ ready: false, error: null });
  useEffect(() => {
    let cancelled = false;
    setState({ ready: false, error: null });
    initializeDatabase().then(() => {
      if (!cancelled) setState({ ready: true, error: null });
    }).catch((error: unknown) => {
      if (!cancelled) setState({ ready: false, error: friendlyError(error, 'Could not open your on-device ledger. Retry to open it again; your data will not be cleared.') });
    });
    return () => { cancelled = true; };
  }, [attempt]);
  return <NavigationThemeProvider value={navigationTheme}><SafeAreaProvider style={styles.screen}>
    <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    {state.ready ? <SelectedMonthProvider><Stack screenOptions={{ headerRight: () => <ThemeControl />, headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.green, headerTitleStyle: { fontWeight: '700' }, headerShadowVisible: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" options={{ title: 'Hishob Book' }} />
      <Stack.Screen name="add-expense" options={{ title: 'Add transaction' }} />
      <Stack.Screen name="edit-expense/[id]" options={{ title: 'Edit transaction' }} />
      <Stack.Screen name="expenses" options={{ title: 'Transactions' }} />
      <Stack.Screen name="categories" options={{ title: 'Categories' }} />
      <Stack.Screen name="monthly-budget" options={{ title: 'Monthly budget' }} />
      <Stack.Screen name="amazon-pay" options={{ title: 'Amazon Pay wallet' }} />
      <Stack.Screen name="reports" options={{ title: 'Reports' }} />
    </Stack></SelectedMonthProvider> : <SafeAreaView style={[styles.screen, { justifyContent: 'center', padding: 24 }]}>
      <View style={styles.card}><Text style={styles.title}>Hishob Book</Text><Text style={styles.muted}>Your money. Your device. Your peace of mind.</Text>
        {state.error ? <><Text accessibilityRole="alert" style={styles.error}>{state.error}</Text><Button title="Retry opening ledger" onPress={() => setAttempt((value) => value + 1)} /></> : <><ActivityIndicator color={colors.green} accessibilityLabel="Opening local database" /><Text style={styles.text}>Opening your local ledger…</Text></>}
      </View>
    </SafeAreaView>}
  </SafeAreaProvider></NavigationThemeProvider>;
}
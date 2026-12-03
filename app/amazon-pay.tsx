import { useCallback, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { addAmazonPayMoney, getAmazonPayBalance, setAmazonPayBalance } from '../src/database/walletRepository';
import { amountTextSchema, walletBalanceTextSchema } from '../src/utils/validation';
import { useFocusData } from '../src/hooks/useFocusData';
import { friendlyError } from '../src/hooks/errors';
import { useTheme } from '../src/theme';
import { ThemedPicker } from '../src/components/ThemedPicker';
import { Screen, LoadState } from '../src/components/Screen';
import { SummaryCard } from '../src/components/SummaryCard';
import { Button } from '../src/components/Button';

export default function AmazonPayScreen() {
  const { colors, styles, mode: themeMode } = useTheme();
  const load = useCallback(getAmazonPayBalance, []);
  const { data, loading, error, reload } = useFocusData(load);
  const [mode, setMode] = useState<'set' | 'add'>('set');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  async function save() {
    if (saving) return;
    setSaved(false);
    const parsed = (mode === 'set' ? walletBalanceTextSchema : amountTextSchema).safeParse(amount);
    if (!parsed.success) { setSaveError(parsed.error.issues[0].message); return; }
    setSaving(true);
    setSaveError(null);
    try {
      if (mode === 'set') await setAmazonPayBalance(Number(parsed.data));
      else await addAmazonPayMoney(Number(parsed.data));
      setAmount('');
      setSaved(true);
      await reload();
    } catch (cause) { setSaveError(friendlyError(cause, 'Could not update your wallet. Please try again.')); }
    finally { setSaving(false); }
  }
  return <Screen>
    <Text style={styles.title}>Amazon Pay</Text>
    <Text style={styles.muted}>Manual local tracking only. No Amazon connection, payment or transfer. This wallet carries across months; changing the selected month never resets it.</Text>
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data && <>
      <SummaryCard title="Amazon Pay balance · carries across months" amount={data.remaining} emphasized hint="Current available balance across all transaction dates" />
      {data.remaining < 0 && <Text accessibilityRole="alert" style={styles.error}>Balance is below zero. Transactions are not blocked; add money or adjust the available balance.</Text>}
      <View style={styles.card}>
        <Text style={styles.heading}>{data.entries === 0 ? 'Set your initial available balance' : 'Manage your available balance'}</Text>
        <ThemedPicker accessibilityLabel="Wallet action" enabled={!saving} selectedValue={mode} onValueChange={(value) => { setMode(value); setSaveError(null); setSaved(false); }}>
          <Picker.Item label={data.entries === 0 ? 'Set initial available balance' : 'Adjust current available balance'} value="set" />
          <Picker.Item label="Add money (top up)" value="add" />
        </ThemedPicker>
        <Text style={styles.muted}>{mode === 'set' ? 'Enter what is available now, after any transactions already recorded. This replaces the available balance, not your transaction history. Zero is allowed.' : 'Enter a positive amount to add to the current balance. This is not an expense or investment and does not change any monthly budget.'}</Text>
        <Text style={styles.label}>{mode === 'set' ? 'Available balance now (Rs.)' : 'Money to add (Rs.)'}</Text>
        <TextInput keyboardAppearance={themeMode} accessibilityLabel="Amazon Pay amount in rupees" style={styles.input} value={amount} onChangeText={(text) => { setAmount(text); setSaved(false); }} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.muted} editable={!saving} />
        {saveError && <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text>}
        {saved && <Text accessibilityLiveRegion="polite" style={styles.text}>Amazon Pay balance updated.</Text>}
        <Button title={saving ? 'Saving…' : mode === 'set' ? 'Set available balance' : 'Add money'} disabled={saving} onPress={() => { void save(); }} />
      </View>
      <SummaryCard title="Net manual credits · all time" amount={data.credits} hint="Top-ups plus signed balance corrections, not income" />
      <SummaryCard title="Amazon Pay outflow · all time" amount={data.spent} hint="Expenses + investments. Editing, deleting or changing a transaction’s source recalculates the balance automatically" />
    </>}
  </Screen>;
}
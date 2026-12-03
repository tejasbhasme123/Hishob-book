import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export function ThemeControl() {
  const { colors, styles, preference, setPreference, mode, error } = useTheme();
  const [visible, setVisible] = useState(false);
  const insets = useSafeAreaInsets();
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Change theme, current preference: ${preference}`}
      accessibilityHint={error ?? 'Choose System, Light or Dark appearance'} accessibilityState={{ expanded: visible }}
      onPress={() => setVisible(true)}
      style={({ pressed }) => ({ width: 44, height: 44, marginRight: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: pressed ? colors.greenSoft : 'transparent' })}>
      <Text style={{ color: colors.green, fontSize: 24 }} aria-hidden>{mode === 'dark' ? '☾' : '☀'}</Text>
    </Pressable>
    <Modal visible={visible} transparent animationType="none" onRequestClose={() => setVisible(false)}>
      <View style={{ flex: 1, paddingTop: insets.top + 56, paddingBottom: Math.max(insets.bottom, 12), paddingRight: Math.max(insets.right, 12), paddingLeft: 12, alignItems: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss theme menu" onPress={() => setVisible(false)} style={StyleSheet.absoluteFill} />
        <ScrollView accessibilityViewIsModal style={{ width: '100%', maxWidth: 260, maxHeight: '100%', flexGrow: 0, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }} contentContainerStyle={{ padding: 12, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={styles.label}>Appearance</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close theme menu" onPress={() => setVisible(false)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.text, fontSize: 24 }}>×</Text>
            </Pressable>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Appearance" style={{ gap: 4 }}>
            {(['system', 'light', 'dark'] as const).map((option) => <Pressable key={option}
              accessibilityRole="radio" accessibilityLabel={`${option[0].toUpperCase()}${option.slice(1)} theme`}
              accessibilityState={{ checked: preference === option }} aria-checked={preference === option}
              onPress={() => { setPreference(option); setVisible(false); }}
              style={({ pressed }) => ({ minHeight: 44, padding: 12, borderRadius: 10,
                backgroundColor: preference === option ? colors.green : colors.card, opacity: pressed ? 0.75 : 1 })}>
              <Text style={{ color: preference === option ? colors.onPrimary : colors.text, fontSize: 15, fontWeight: '700' }}>{option[0].toUpperCase()}{option.slice(1)}{preference === option ? ' ✓' : ''}</Text>
            </Pressable>)}
          </View>
          <Text accessibilityLiveRegion="polite" style={styles.muted}>{preference === 'system' ? `Following your device · ${mode}` : `${mode === 'dark' ? 'Dark' : 'Light'} appearance`} · {error ? 'session only' : 'stored only on this device'}</Text>
          {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        </ScrollView>
      </View>
    </Modal>
  </>;
}
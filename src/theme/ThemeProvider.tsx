import { useMemo, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
import { ThemeContext } from './ThemeContext';
import { createThemeStyles } from './styles';
import { getThemeColors } from './palettes';
import { loadThemePreference, resolveTheme, saveThemePreference, type ThemePreference } from './preferences';
import { themeStorage } from './storage';

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [settings, setSettings] = useState(() => loadThemePreference(themeStorage));
  const mode = resolveTheme(settings.preference, system);
  const colors = getThemeColors(mode);
  const styles = useMemo(() => createThemeStyles(colors), [colors]);
  const value = useMemo(() => ({
    ...settings, mode, colors, styles,
    setPreference: (preference: ThemePreference) => {
      const error = saveThemePreference(themeStorage, preference);
      setSettings({ preference, error });
    },
  }), [settings, mode, colors, styles]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
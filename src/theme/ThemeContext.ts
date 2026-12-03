import { createContext } from 'react';
import type { createThemeStyles } from './styles';
import type { ThemeColors } from './palettes';
import type { ThemePreference } from './preferences';

export const ThemeContext = createContext<{
  colors: ThemeColors;
  styles: ReturnType<typeof createThemeStyles>;
  mode: 'light' | 'dark';
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  error: string | null;
} | null>(null);
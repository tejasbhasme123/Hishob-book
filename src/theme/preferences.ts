export type ThemePreference = 'system' | 'light' | 'dark';
export const THEME_STORAGE_KEY = 'pocket-ledger.theme';

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(preference: ThemePreference, system: string | null | undefined): 'light' | 'dark' {
  return preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
}

export interface ThemeStorage {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
}

export function loadThemePreference(storage: ThemeStorage): { preference: ThemePreference; error: string | null } {
  try { return { preference: parseThemePreference(storage.getItemSync(THEME_STORAGE_KEY)), error: null }; }
  catch { return { preference: 'system', error: 'Could not read your saved appearance. Using the device theme; your ledger is unaffected.' }; }
}

export function saveThemePreference(storage: ThemeStorage, preference: ThemePreference): string | null {
  try { storage.setItemSync(THEME_STORAGE_KEY, preference); return null; }
  catch { return 'Appearance changed for this session only. Could not save it on this device. Choose an option again to retry.'; }
}
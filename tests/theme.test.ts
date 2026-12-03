import { afterEach, describe, expect, it, vi } from 'vitest';
import { getThemeColors } from '../src/theme/palettes';
import { loadThemePreference, parseThemePreference, resolveTheme, saveThemePreference, THEME_STORAGE_KEY, type ThemeStorage } from '../src/theme/preferences';
import { toPieChartData } from '../src/utils/calculations';

afterEach(() => { vi.unstubAllGlobals(); });

describe('appearance selection', () => {
  it.each(['light', 'dark', 'system'] as const)('accepts %s', (value) => {
    expect(parseThemePreference(value)).toBe(value);
  });
  it.each([null, undefined, '', 'sepia', 'DARK', '{}'])('falls back safely for %s', (value) => {
    expect(parseThemePreference(value)).toBe('system');
  });
  it('follows device changes only when System is selected', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', 'light')).toBe('light');
    expect(resolveTheme('system', null)).toBe('light');
    expect(resolveTheme('dark', 'light')).toBe('dark');
    expect(resolveTheme('light', 'dark')).toBe('light');
  });
});

describe('local preference persistence', () => {
  it('browser adapter retains each choice after module reload without touching other data', async () => {
    const data = new Map<string, string>([['TEST-unrelated-key', 'keep']]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    });
    const { themeStorage } = await import('../src/theme/storage.web');
    expect(loadThemePreference(themeStorage)).toEqual({ preference: 'system', error: null });
    for (const preference of ['dark', 'light', 'system'] as const) {
      expect(saveThemePreference(themeStorage, preference)).toBeNull();
      vi.resetModules();
      const reloaded = await import('../src/theme/storage.web');
      expect(loadThemePreference(reloaded.themeStorage)).toEqual({ preference, error: null });
      expect(data.get(THEME_STORAGE_KEY)).toBe(preference);
    }
    expect(data.get('TEST-unrelated-key')).toBe('keep');
    expect(data.size).toBe(2);
  });
  it('native adapter uses a separate SQLite kv database and synchronous initialization', async () => {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE storage (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const names: string[] = [];
    // Real SQL storage contract; the native Expo bridge still needs device testing.
    vi.doMock('expo-sqlite/kv-store', () => ({ SQLiteStorage: class implements ThemeStorage {
      constructor(name: string) { names.push(name); }
      getItemSync(key: string) { return (db.prepare('SELECT value FROM storage WHERE key = ?').get(key)?.value as string | undefined) ?? null; }
      setItemSync(key: string, value: string) { db.prepare('INSERT OR REPLACE INTO storage VALUES (?, ?)').run(key, value); }
    } }));
    try {
      vi.resetModules();
      const first = await import('../src/theme/storage');
      expect(saveThemePreference(first.themeStorage, 'dark')).toBeNull();
      vi.resetModules();
      const reopened = await import('../src/theme/storage');
      expect(loadThemePreference(reopened.themeStorage).preference).toBe('dark');
      expect(names).toEqual(['pocket-ledger-settings.sqlite', 'pocket-ledger-settings.sqlite']);
    } finally { db.close(); vi.doUnmock('expo-sqlite/kv-store'); }
  });
  it('blocked browser reads fall back without throwing', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('TEST blocked'); } });
    const { themeStorage } = await import('../src/theme/storage.web');
    expect(loadThemePreference(themeStorage)).toEqual({ preference: 'system', error: expect.stringContaining('ledger is unaffected') });
  });
  it('failed writes report session-only behavior and can be retried', () => {
    const storage: ThemeStorage = { getItemSync: () => null, setItemSync: vi.fn().mockImplementationOnce(() => { throw new Error('TEST full'); }) };
    expect(saveThemePreference(storage, 'dark')).toContain('session only');
    expect(saveThemePreference(storage, 'dark')).toBeNull();
    expect(storage.setItemSync).toHaveBeenLastCalledWith(THEME_STORAGE_KEY, 'dark');
  });
});

function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const rgb = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

describe.each(['light', 'dark'] as const)('%s palette', (mode) => {
  it('keeps normal labels, buttons and warnings at WCAG AA text contrast', () => {
    const c = getThemeColors(mode);
    for (const [text, background] of [
      [c.text, c.background], [c.text, c.card], [c.muted, c.card], [c.muted, c.background],
      [c.green, c.greenSoft], [c.onPrimary, c.green], [c.danger, c.dangerSoft],
      [c.danger, c.card], [c.onEmphasis, c.emphasis], [c.emphasisMuted, c.emphasis], [c.emphasisDanger, c.emphasis],
    ]) expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
  it('themes chart slices and legend without changing financial totals', () => {
    const c = getThemeColors(mode);
    const totals = [{ category_id: 1, category_name: 'TEST category', total: 123.45 }];
    expect(toPieChartData(totals, c.chart, c.muted)).toEqual([
      { name: 'TEST category', amount: 123.45, color: c.chart[0], legendFontColor: c.muted, legendFontSize: 12 },
    ]);
    expect(totals[0].total).toBe(123.45);
  });
});
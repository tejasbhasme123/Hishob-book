import type { ThemeStorage } from './preferences';

// Synchronous read before the first React render; no light-to-dark reload flash.
// Access stays inside methods so unavailable/blocked storage is caught by callers.
export const themeStorage: ThemeStorage = {
  getItemSync: (key) => localStorage.getItem(key),
  setItemSync: (key, value) => localStorage.setItem(key, value),
};
import { SQLiteStorage } from 'expo-sqlite/kv-store';

// Separate, tiny preference database: failures never block the financial ledger.
export const themeStorage = new SQLiteStorage('pocket-ledger-settings.sqlite');
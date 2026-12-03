import * as SQLite from 'expo-sqlite';
import { browserConnection } from './browserConnection';

export const DEFAULT_CATEGORIES = ['House Rent', 'Electricity Bill', 'Water Bill', 'Internet Bill', 'Groceries', 'Transport', 'Mobile Recharge', 'Medical', 'Education', 'Entertainment', 'Shopping', 'Other'];

let connection: Promise<SQLite.SQLiteDatabase> | undefined;

// A single initialization promise prevents screens racing database creation.
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!connection) {
    connection = openAndInitialize().catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

export async function initializeDatabase(): Promise<void> {
  await getDatabase();
}

async function openAndInitialize(): Promise<SQLite.SQLiteDatabase> {
  const db = browserConnection(await SQLite.openDatabaseAsync('pocket-ledger.sqlite'));
  try {
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if ((version?.user_version ?? 0) > 3) throw new Error('This database requires a newer version of Hishob Book.');
    await db.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.execAsync(`
        CREATE TABLE IF NOT EXISTS categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name)) > 0),
          is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0, 1)),
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS monthly_budgets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          month_key TEXT NOT NULL UNIQUE CHECK(length(month_key) = 7),
          salary_amount REAL NOT NULL CHECK(salary_amount > 0),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
          amount REAL NOT NULL CHECK(amount > 0),
          expense_date TEXT NOT NULL CHECK(length(expense_date) = 10),
          month_key TEXT NOT NULL CHECK(month_key = substr(expense_date, 1, 7)),
          note TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS expenses_month_date ON expenses(month_key, expense_date DESC);
        CREATE INDEX IF NOT EXISTS expenses_category ON expenses(category_id);
        CREATE TRIGGER IF NOT EXISTS protect_default_category_delete
          BEFORE DELETE ON categories WHEN OLD.is_default = 1
          BEGIN SELECT RAISE(ABORT, 'Default categories cannot be deleted.'); END;
      `);
      if ((version?.user_version ?? 0) < 1) {
        const now = new Date().toISOString();
        for (const name of DEFAULT_CATEGORIES) {
          await transaction.runAsync('INSERT OR IGNORE INTO categories (name, is_default, created_at) VALUES (?, ?, ?)', name, 1, now);
        }
        await transaction.execAsync('PRAGMA user_version = 1;');
      }
      // Additive and atomic: preserve every existing row/ID and classify old expenses as Salary.
      if ((version?.user_version ?? 0) < 2) {
        await transaction.execAsync(`
          ALTER TABLE expenses ADD COLUMN payment_source TEXT NOT NULL DEFAULT 'salary'
            CHECK(payment_source IN ('salary', 'amazon_pay'));
          CREATE TABLE amazon_pay_credits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount REAL NOT NULL,
            kind TEXT NOT NULL CHECK(kind IN ('topup', 'adjustment')),
            created_at TEXT NOT NULL,
            CHECK(kind != 'topup' OR amount > 0)
          );
          PRAGMA user_version = 2;
        `);
      }
      // Expand only: retain category/transaction IDs, history and payment sources.
      if ((version?.user_version ?? 0) < 3) {
        await transaction.execAsync(`
          ALTER TABLE categories ADD COLUMN type TEXT NOT NULL DEFAULT 'expense'
            CHECK(type IN ('expense', 'investment'));
          DROP TRIGGER IF EXISTS protect_default_category_update;
          CREATE TRIGGER protect_category_default_flag
            BEFORE UPDATE OF is_default ON categories WHEN NEW.is_default != OLD.is_default
            BEGIN SELECT RAISE(ABORT, 'Category built-in status cannot be changed.'); END;
          PRAGMA user_version = 3;
        `);
      }
    });
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}
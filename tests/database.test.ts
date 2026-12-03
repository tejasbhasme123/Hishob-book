import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ OS: 'ios' }));
const queries = vi.hoisted(() => [] as { sql: string; params: unknown[] }[]);
const fixture = vi.hoisted(() => ({ sql: '', failMigration: false, failCategoryMigration: false, closed: null as { version: number; columns: string[]; categoryColumns: string[]; triggers: string[] } | null }));
vi.mock('react-native', () => ({ Platform: platform }));

// Execute real SQLite SQL with a small async adapter, without requiring a simulator.
// expo-sqlite's native bridge is exercised separately on a physical device.
vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => {
    const sqlite = new DatabaseSync(':memory:');
    if (fixture.sql) sqlite.exec(fixture.sql);
    const adapter = {
      execAsync: async (sql: string) => {
        sqlite.exec(sql);
        if (fixture.failMigration && sql.includes('ALTER TABLE expenses')) {
          fixture.failMigration = false;
          throw new Error('TEST migration failure');
        }
        if (fixture.failCategoryMigration && sql.includes('ALTER TABLE categories')) {
          fixture.failCategoryMigration = false;
          throw new Error('TEST category migration failure');
        }
      },
      runAsync: async (sql: string, ...params: (string | number | null)[]) => {
        const result = sqlite.prepare(sql).run(...params);
        return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
      },
      getFirstAsync: async (sql: string, ...params: (string | number | null)[]) => {
        queries.push({ sql, params });
        return sqlite.prepare(sql).get(...params) ?? null;
      },
      getAllAsync: async (sql: string, ...params: (string | number | null)[]) => {
        queries.push({ sql, params });
        return sqlite.prepare(sql).all(...params);
      },
      closeAsync: async () => {
        fixture.closed = {
          version: Number(sqlite.prepare('PRAGMA user_version').get()!.user_version),
          columns: sqlite.prepare('PRAGMA table_info(expenses)').all().map((row) => String(row.name)),
          categoryColumns: sqlite.prepare('PRAGMA table_info(categories)').all().map((row) => String(row.name)),
          triggers: sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all().map((row) => String(row.name)),
        };
        sqlite.close();
      },
      withTransactionAsync: async (callback: () => Promise<void>) => {
        sqlite.exec('BEGIN');
        try { await callback(); sqlite.exec('COMMIT'); }
        catch (error) { sqlite.exec('ROLLBACK'); throw error; }
      },
      withExclusiveTransactionAsync: async (callback: (transaction: unknown) => Promise<void>) => {
        if (platform.OS === 'web') throw new Error('Exclusive transactions are not supported on web');
        sqlite.exec('BEGIN');
        try { await callback(adapter); sqlite.exec('COMMIT'); }
        catch (error) { sqlite.exec('ROLLBACK'); throw error; }
      },
    };
    return adapter;
  },
}));

beforeEach(() => {
  vi.resetModules();
  fixture.sql = '';
  fixture.failMigration = false;
  fixture.failCategoryMigration = false;
  fixture.closed = null;
  queries.length = 0;
});

// Original v1 shapes with stable IDs, timestamps, custom/default categories and a budget.
const legacyDatabase = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL COLLATE NOCASE UNIQUE, is_default INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
  CREATE TABLE monthly_budgets (id INTEGER PRIMARY KEY AUTOINCREMENT, month_key TEXT NOT NULL UNIQUE, salary_amount REAL NOT NULL CHECK(salary_amount > 0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT, amount REAL NOT NULL CHECK(amount > 0), expense_date TEXT NOT NULL, month_key TEXT NOT NULL, note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
  INSERT INTO categories VALUES (31, 'TEST legacy custom', 0, 'original'), (32, 'Other', 1, 'original');
  INSERT INTO monthly_budgets VALUES (77, '2026-11', 1000, 'original', 'original');
  INSERT INTO expenses VALUES (42, 31, 125.50, '2026-11-05', '2026-11', 'TEST original note', 'original', 'original');
  CREATE TRIGGER protect_default_category_update BEFORE UPDATE ON categories WHEN OLD.is_default = 1
    BEGIN SELECT RAISE(ABORT, 'Default categories cannot be edited.'); END;
  CREATE TRIGGER protect_default_category_delete BEFORE DELETE ON categories WHEN OLD.is_default = 1
    BEGIN SELECT RAISE(ABORT, 'Default categories cannot be deleted.'); END;
  PRAGMA user_version = 1;
`;

const v2Database = `${legacyDatabase}
  ALTER TABLE expenses ADD COLUMN payment_source TEXT NOT NULL DEFAULT 'salary' CHECK(payment_source IN ('salary', 'amazon_pay'));
  CREATE TABLE amazon_pay_credits (id INTEGER PRIMARY KEY AUTOINCREMENT, amount REAL NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL);
  INSERT INTO amazon_pay_credits VALUES (9, 50, 'topup', 'original');
  UPDATE expenses SET payment_source = 'amazon_pay' WHERE id = 42;
  PRAGMA user_version = 2;`;

describe.each(['ios', 'web'])('SQLite repository integration (%s)', (os) => {
  beforeEach(() => { platform.OS = os; });
  it('paginates 85 monthly rows with stable date/id ties and complete category/source joins', async () => {
    const expenses = await import('../src/database/expenseRepository');
    const categories = await import('../src/database/categoryRepository');
    const category_id = await categories.addCategory('TEST paged investment', 'investment');
    const older: number[] = [];
    const newer: number[] = [];
    for (let index = 0; index < 85; index++) {
      const ids = index % 2 ? newer : older;
      ids.push(await expenses.addExpense({ category_id, amount: 1, expense_date: index % 2 ? '2026-11-20' : '2026-11-01', payment_source: 'amazon_pay', note: `TEST page ${index}` }));
    }
    await expenses.addExpense({ category_id, amount: 1, expense_date: '2026-12-01' });
    const expected = [...newer.reverse(), ...older.reverse()];
    const actual: number[] = [];
    for (let page = 1; page <= 5; page++) {
      const result = await expenses.getExpensesPageByMonth('2026-11', page);
      expect(result).toMatchObject({ total: 85, page, pageCount: 5 });
      expect(result.items).toHaveLength(page === 5 ? 5 : 20);
      expect(result.items.map((row) => row.id)).toEqual(expected.slice((page - 1) * 20, page * 20));
      expect(result.items.every((row) => row.category_name === 'TEST paged investment' && row.category_type === 'investment' && row.payment_source === 'amazon_pay' && row.note?.startsWith('TEST page'))).toBe(true);
      actual.push(...result.items.map((row) => row.id));
    }
    expect(new Set(actual).size).toBe(85);
    expect(await expenses.getExpensesPageByMonth('2026-12', 1)).toMatchObject({ total: 1, pageCount: 1 });
    // Existing report/dashboard full-list contract remains unpaged.
    expect(await expenses.getExpensesByMonth('2026-11')).toHaveLength(85);
  });

  it('clamps a deleted or moved final page, oversized requests and empty months', async () => {
    const expenses = await import('../src/database/expenseRepository');
    const base = { category_id: 1, amount: 1, expense_date: '2026-11-01' };
    for (let index = 0; index < 21; index++) await expenses.addExpense(base);
    const last = await expenses.getExpensesPageByMonth('2026-11', 2);
    expect(last.items).toHaveLength(1);
    await expenses.deleteExpense(last.items[0].id);
    const clamped = await expenses.getExpensesPageByMonth('2026-11', 2);
    expect(clamped).toMatchObject({ total: 20, page: 1, pageCount: 1 });
    expect(clamped.items).toHaveLength(20);
    const added = await expenses.addExpense(base);
    await expenses.updateExpense(added, { ...base, expense_date: '2026-12-01' });
    expect(await expenses.getExpensesPageByMonth('2026-11', 2)).toEqual(clamped);
    expect(await expenses.getExpensesPageByMonth('2026-11', Number.MAX_SAFE_INTEGER)).toEqual(clamped);
    expect(await expenses.getExpensesPageByMonth('2027-01', 4)).toEqual({ items: [], total: 0, page: 1, pageCount: 1 });
  });

  it('rejects invalid months and non-positive, fractional or unsafe pages', async () => {
    const { getExpensesPageByMonth } = await import('../src/database/expenseRepository');
    for (const page of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      await expect(getExpensesPageByMonth('2026-11', page)).rejects.toThrow('Page');
    }
    for (const month of ['2026-13', '2026-1', "2026-11' OR 1=1 --"]) {
      await expect(getExpensesPageByMonth(month, 1)).rejects.toThrow();
    }
  });

  it('uses separate parameterized count and bounded row SQL, not full-month slicing', async () => {
    const expenses = await import('../src/database/expenseRepository');
    for (let index = 0; index < 41; index++) {
      await expenses.addExpense({ category_id: 1, amount: 1, expense_date: '2026-11-01' });
    }
    queries.length = 0;
    expect(await expenses.getExpensesPageByMonth('2026-11', 2)).toMatchObject({ total: 41, page: 2, pageCount: 3 });
    expect(queries).toHaveLength(2);
    expect(queries[0]).toEqual({ sql: 'SELECT COUNT(*) AS total FROM expenses WHERE month_key = ?', params: ['2026-11'] });
    expect(queries[1].sql).toMatch(/ORDER BY e\.expense_date DESC, e\.id DESC LIMIT \? OFFSET \?/);
    expect(queries[1].params).toEqual(['2026-11', 20, 20]);
  });

  it('returns exactly one full page at the 20-row boundary', async () => {
    const expenses = await import('../src/database/expenseRepository');
    for (let index = 0; index < 20; index++) {
      await expenses.addExpense({ category_id: 1, amount: 1, expense_date: '2026-11-01' });
    }
    const result = await expenses.getExpensesPageByMonth('2026-11', 2);
    expect(result).toMatchObject({ total: 20, page: 1, pageCount: 1 });
    expect(result.items).toHaveLength(20);
  });

  it('seeds twelve defaults once and enables foreign keys', async () => {
    const { initializeDatabase, getDatabase } = await import('../src/database/database');
    const { getAllCategories } = await import('../src/database/categoryRepository');
    await Promise.all([initializeDatabase(), initializeDatabase()]);
    expect(await getAllCategories()).toHaveLength(12);
    await initializeDatabase();
    expect(await getAllCategories()).toHaveLength(12);
    const db = await getDatabase();
    expect(await db.getFirstAsync('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 3 });
    expect((await getAllCategories()).every((row) => row.type === 'expense')).toBe(true);
  });

  it('migrates v1 without changing IDs, data, budgets, categories or Salary accounting', async () => {
    fixture.sql = legacyDatabase;
    const { getDatabase, initializeDatabase } = await import('../src/database/database');
    const expenses = await import('../src/database/expenseRepository');
    const { getAllCategories } = await import('../src/database/categoryRepository');
    const { getBudgetByMonth } = await import('../src/database/budgetRepository');
    const { getAmazonPayBalance } = await import('../src/database/walletRepository');
    expect(await expenses.getExpenseById(42)).toMatchObject({ id: 42, category_id: 31, amount: 125.5, note: 'TEST original note', created_at: 'original', updated_at: 'original', payment_source: 'salary' });
    expect(await getBudgetByMonth('2026-11')).toMatchObject({ id: 77, salary_amount: 1000, created_at: 'original', updated_at: 'original' });
    expect((await getAllCategories()).map((row) => row.id).sort()).toEqual([31, 32]);
    expect(await expenses.getExpenseSourceTotalsByMonth('2026-11')).toEqual({ salary: 125.5, amazon_pay: 0 });
    expect(await getAmazonPayBalance()).toEqual({ credits: 0, spent: 0, remaining: 0, entries: 0 });
    await initializeDatabase();
    expect(await (await getDatabase()).getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 3 });
    expect((await getAllCategories()).every((row) => row.type === 'expense')).toBe(true);
    expect(await expenses.addExpense({ category_id: 31, amount: 1, expense_date: '2026-11-06' })).toBe(43);
  });

  it('rolls back a failed migration, leaves v1 intact and permits retry', async () => {
    fixture.sql = legacyDatabase;
    fixture.failMigration = true;
    const { initializeDatabase } = await import('../src/database/database');
    await expect(initializeDatabase()).rejects.toThrow('TEST migration failure');
    expect(fixture.closed?.version).toBe(1);
    expect(fixture.closed?.columns).not.toContain('payment_source');
    await initializeDatabase();
    const expenses = await import('../src/database/expenseRepository');
    expect((await expenses.getExpenseById(42))?.payment_source).toBe('salary');
  });

  it('migrates an existing v2 ledger preserving credits, sources and history without reseeding', async () => {
    fixture.sql = v2Database;
    const { getAmazonPayBalance } = await import('../src/database/walletRepository');
    expect(await getAmazonPayBalance()).toEqual({ credits: 50, spent: 125.5, remaining: -75.5, entries: 1 });
    const { getAllCategories } = await import('../src/database/categoryRepository');
    expect(await getAllCategories()).toHaveLength(2);
    expect((await getAllCategories()).every((row) => row.type === 'expense')).toBe(true);
    const expenses = await import('../src/database/expenseRepository');
    expect(await expenses.getExpenseById(42)).toMatchObject({ id: 42, category_id: 31, category_type: 'expense', payment_source: 'amazon_pay', created_at: 'original', updated_at: 'original', note: 'TEST original note' });
    expect(await expenses.getMonthlyOutflowTotals('2026-11')).toEqual({ expenses: 125.5, investments: 0, grand_total: 125.5 });
  });

  it('rolls back v3 schema, version and trigger changes together and permits retry', async () => {
    fixture.sql = v2Database;
    fixture.failCategoryMigration = true;
    const { initializeDatabase, getDatabase } = await import('../src/database/database');
    await expect(initializeDatabase()).rejects.toThrow('TEST category migration failure');
    expect(fixture.closed?.version).toBe(2);
    expect(fixture.closed?.categoryColumns).not.toContain('type');
    expect(fixture.closed?.triggers).toContain('protect_default_category_update');
    expect(fixture.closed?.triggers).not.toContain('protect_category_default_flag');
    await initializeDatabase();
    expect(await (await getDatabase()).getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 3 });
    const categories = await import('../src/database/categoryRepository');
    await categories.updateCategory(32, 'TEST editable built-in', 'investment');
    expect((await categories.getAllCategories()).find((row) => row.id === 32)).toMatchObject({ name: 'TEST editable built-in', type: 'investment', is_default: 1, created_at: 'original' });
  });

  it('reopens v3 without altering category classification or history', async () => {
    fixture.sql = `${v2Database}
      ALTER TABLE categories ADD COLUMN type TEXT NOT NULL DEFAULT 'expense' CHECK(type IN ('expense', 'investment'));
      DROP TRIGGER protect_default_category_update;
      CREATE TRIGGER protect_category_default_flag BEFORE UPDATE OF is_default ON categories WHEN NEW.is_default != OLD.is_default
        BEGIN SELECT RAISE(ABORT, 'Category built-in status cannot be changed.'); END;
      UPDATE categories SET name = 'TEST SIP', type = 'investment' WHERE id = 32;
      PRAGMA user_version = 3;`;
    const categories = await import('../src/database/categoryRepository');
    expect(await categories.getAllCategories()).toHaveLength(2);
    expect((await categories.getAllCategories()).find((row) => row.id === 32)).toMatchObject({ name: 'TEST SIP', type: 'investment', is_default: 1 });
    await categories.updateCategory(32, 'TEST shares', 'investment');
    await expect(categories.deleteCategory(32)).rejects.toThrow('Default');
  });

  it('rejects a future database version without downgrading it', async () => {
    fixture.sql = `${legacyDatabase} PRAGMA user_version = 4;`;
    const { initializeDatabase } = await import('../src/database/database');
    await expect(initializeDatabase()).rejects.toThrow('newer version');
    expect(fixture.closed?.version).toBe(4);
  });

  it('keeps Amazon Pay global while Salary budgets and reports stay monthly', async () => {
    const wallet = await import('../src/database/walletRepository');
    const expenses = await import('../src/database/expenseRepository');
    const budgets = await import('../src/database/budgetRepository');
    await budgets.upsertMonthlyBudget('2026-11', 1000);
    await budgets.upsertMonthlyBudget('2026-12', 2000);
    await wallet.setAmazonPayBalance(500);
    const base = { category_id: 1, expense_date: '2026-11-01', amount: 100 };
    const salaryId = await expenses.addExpense(base);
    expect((await expenses.getExpenseById(salaryId))?.payment_source).toBe('salary');
    await expenses.addExpense({ ...base, amount: 50, payment_source: 'amazon_pay' });
    await expenses.addExpense({ ...base, amount: 75, expense_date: '2026-12-01', payment_source: 'amazon_pay' });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(375);
    const november = await expenses.getExpenseSourceTotalsByMonth('2026-11');
    expect(november).toEqual({ salary: 100, amazon_pay: 50 });
    expect((await budgets.getBudgetByMonth('2026-11'))!.salary_amount - november.salary).toBe(900);
    expect(await expenses.getTotalExpensesByMonth('2026-11')).toBe(150);
    expect((await expenses.getExpensesGroupedByCategory('2026-11'))[0].total).toBe(150);
    expect(await expenses.getExpenseSourceTotalsByMonth('2026-12')).toEqual({ salary: 0, amazon_pay: 75 });
    expect((await budgets.getBudgetByMonth('2026-12'))?.salary_amount).toBe(2000);
    expect(await expenses.getExpenseSourceTotalsByMonth('2027-01')).toEqual({ salary: 0, amazon_pay: 0 });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(375);
  });

  it('recalculates balances after source switches, amount edits, month moves and deletion', async () => {
    const wallet = await import('../src/database/walletRepository');
    const expenses = await import('../src/database/expenseRepository');
    await wallet.addAmazonPayMoney(100);
    const base = { category_id: 1, amount: 40, expense_date: '2026-11-01' };
    const id = await expenses.addExpense(base);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(100);
    await expenses.updateExpense(id, { ...base, payment_source: 'amazon_pay' });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(60);
    expect(await expenses.getExpenseSourceTotalsByMonth('2026-11')).toEqual({ salary: 0, amazon_pay: 40 });
    await expenses.updateExpense(id, { ...base, amount: 120, expense_date: '2027-01-02', payment_source: 'amazon_pay' });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(-20);
    expect(await expenses.getTotalExpensesByMonth('2026-11')).toBe(0);
    await expenses.updateExpense(id, { ...base, payment_source: 'salary' });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(100);
    await expenses.deleteExpense(id);
    expect(await expenses.getTotalExpensesByMonth('2026-11')).toBe(0);
    const amazonId = await expenses.addExpense({ ...base, payment_source: 'amazon_pay' });
    await expenses.deleteExpense(amazonId);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(100);
  });

  it('sets current available balance after historical debits, supports zero and signed corrections', async () => {
    const wallet = await import('../src/database/walletRepository');
    const expenses = await import('../src/database/expenseRepository');
    await expenses.addExpense({ category_id: 1, amount: 40, expense_date: '2026-10-01', payment_source: 'amazon_pay' });
    await wallet.setAmazonPayBalance(100);
    expect(await wallet.getAmazonPayBalance()).toEqual({ credits: 140, spent: 40, remaining: 100, entries: 1 });
    await wallet.addAmazonPayMoney(0.1);
    await wallet.addAmazonPayMoney(0.2);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(100.3);
    await wallet.setAmazonPayBalance(0);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(0);
    await wallet.setAmazonPayBalance(0);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(0);
    await wallet.addAmazonPayMoney(10);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(10);
    const { getDatabase } = await import('../src/database/database');
    const db = await getDatabase();
    const entries = await db.getAllAsync<{ amount: number }>('SELECT amount FROM amazon_pay_credits WHERE kind = ?', 'adjustment');
    expect(entries.map((row) => row.amount)).toEqual([140, -100.3, 0]);
  });

  it('validates wallet amounts and payment sources at repository and SQL boundaries', async () => {
    const wallet = await import('../src/database/walletRepository');
    const expenses = await import('../src/database/expenseRepository');
    for (const invalid of [-1, 1.001, NaN, Infinity, 1_000_000_001]) {
      await expect(wallet.setAmazonPayBalance(invalid)).rejects.toThrow();
      await expect(wallet.addAmazonPayMoney(invalid)).rejects.toThrow();
    }
    await expect(wallet.addAmazonPayMoney(0)).rejects.toThrow();
    await wallet.setAmazonPayBalance(0);
    const base = { category_id: 1, amount: 1, expense_date: '2026-11-01' };
    // @ts-expect-error Deliberately invalid external input.
    await expect(expenses.addExpense({ ...base, payment_source: 'cash' })).rejects.toThrow();
    const id = await expenses.addExpense(base);
    const { getDatabase } = await import('../src/database/database');
    await expect((await getDatabase()).runAsync('UPDATE expenses SET payment_source = ? WHERE id = ?', 'cash', id)).rejects.toThrow();
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(0);
  });

  // Native exclusive connections are not emulated by this adapter.
  if (os === 'web') it('serializes simultaneous browser balance corrections and topups', async () => {
    const wallet = await import('../src/database/walletRepository');
    await Promise.all([wallet.setAmazonPayBalance(100), wallet.setAmazonPayBalance(50), wallet.addAmazonPayMoney(10)]);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(60);
  });

  it('allows default name/type editing, protects deletion and status, and enforces unique names', async () => {
    const categories = await import('../src/database/categoryRepository');
    const first = (await categories.getAllCategories())[0];
    await expect(categories.deleteCategory(first.id)).rejects.toThrow('Default');
    await categories.updateCategory(first.id, 'TEST renamed default', 'investment');
    expect((await categories.getAllCategories()).find((row) => row.id === first.id)).toMatchObject({ name: 'TEST renamed default', type: 'investment', is_default: 1 });
    const { getDatabase } = await import('../src/database/database');
    const db = await getDatabase();
    await expect(db.runAsync('UPDATE categories SET is_default = 0 WHERE id = ?', first.id)).rejects.toThrow('built-in status');
    await expect(db.runAsync('DELETE FROM categories WHERE id = ?', first.id)).rejects.toThrow('Default');
    await expect(categories.addCategory(' groceries ')).rejects.toThrow('already exists');
    const id = await categories.addCategory("Coffee's budget; DROP TABLE expenses;");
    await expect(db.runAsync('UPDATE categories SET is_default = 1 WHERE id = ?', id)).rejects.toThrow('built-in status');
    expect((await categories.getAllCategories()).find((row) => row.id === id)?.name).toBe("Coffee's budget; DROP TABLE expenses;");
    await categories.updateCategory(id, 'Coffee');
    await categories.deleteCategory(id);
    expect(await categories.getAllCategories()).toHaveLength(12);
  });

  it('validates category types in repositories and SQLite', async () => {
    const categories = await import('../src/database/categoryRepository');
    // @ts-expect-error Deliberately invalid external type.
    await expect(categories.addCategory('TEST invalid', 'saving')).rejects.toThrow();
    // @ts-expect-error Deliberately invalid external type.
    await expect(categories.updateCategory(1, 'TEST invalid', 'saving', true)).rejects.toThrow();
    const { getDatabase } = await import('../src/database/database');
    const db = await getDatabase();
    await expect(db.runAsync('UPDATE categories SET type = ? WHERE id = ?', 'saving', 1)).rejects.toThrow();
    await expect(db.runAsync('UPDATE categories SET type = NULL WHERE id = ?', 1)).rejects.toThrow();
    await expect(categories.updateCategory(999, 'TEST missing', 'expense')).rejects.toThrow('not found');
  });

  it('splits both sources, reclassifies history only after confirmation and recalculates edits/deletes', async () => {
    const categories = await import('../src/database/categoryRepository');
    const expenses = await import('../src/database/expenseRepository');
    const wallet = await import('../src/database/walletRepository');
    const budgets = await import('../src/database/budgetRepository');
    await budgets.upsertMonthlyBudget('2026-11', 1000);
    await wallet.addAmazonPayMoney(500);
    const investment = await categories.addCategory('TEST SIP', 'investment');
    const base = { category_id: 1, amount: 100, expense_date: '2026-11-01' };
    await expenses.addExpense(base);
    await expenses.addExpense({ ...base, amount: 50, payment_source: 'amazon_pay' });
    const sip = await expenses.addExpense({ ...base, category_id: investment, amount: 200 });
    await expenses.addExpense({ ...base, category_id: investment, amount: 75, payment_source: 'amazon_pay' });
    await expenses.addExpense({ ...base, category_id: investment, amount: 25, expense_date: '2026-12-01', payment_source: 'amazon_pay' });
    expect(await expenses.getMonthlyOutflowTotals('2026-11')).toEqual({ expenses: 150, investments: 275, grand_total: 425 });
    expect(await expenses.getTotalExpensesByMonth('2026-11')).toBe(150);
    expect(await expenses.getExpenseSourceTotalsByMonth('2026-11')).toEqual({ salary: 300, amazon_pay: 125 });
    expect((await budgets.getBudgetByMonth('2026-11'))!.salary_amount - (await expenses.getExpenseSourceTotalsByMonth('2026-11')).salary).toBe(700);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(350);
    expect((await expenses.getExpensesGroupedByCategory('2026-11')).find((row) => row.category_id === investment)).toMatchObject({ category_type: 'investment', total: 275 });
    const original = await expenses.getExpenseById(sip);
    await expect(categories.updateCategory(investment, 'TEST shares', 'expense')).rejects.toThrow('Confirm reclassification');
    expect((await categories.getAllCategories()).find((row) => row.id === investment)?.name).toBe('TEST SIP');
    await categories.updateCategory(investment, 'TEST shares', 'expense', true);
    expect(await expenses.getMonthlyOutflowTotals('2026-11')).toEqual({ expenses: 425, investments: 0, grand_total: 425 });
    expect(await expenses.getMonthlyOutflowTotals('2026-12')).toEqual({ expenses: 25, investments: 0, grand_total: 25 });
    expect(await expenses.getExpenseById(sip)).toEqual({ ...original, category_name: 'TEST shares', category_type: 'expense' });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(350);
    // Used built-ins are editable too, but historical type changes require confirmation.
    await expect(categories.updateCategory(1, 'TEST built-in shares', 'investment')).rejects.toThrow('Confirm reclassification');
    await categories.updateCategory(1, 'TEST built-in shares', 'investment', true);
    expect(await expenses.getMonthlyOutflowTotals('2026-11')).toEqual({ expenses: 275, investments: 150, grand_total: 425 });
    await expect(categories.deleteCategory(investment)).rejects.toThrow('linked');
    await expenses.updateExpense(sip, { ...base, category_id: 1, amount: 300, payment_source: 'amazon_pay', expense_date: '2026-12-02', note: 'TEST moved investment' });
    expect(await expenses.getMonthlyOutflowTotals('2026-11')).toEqual({ expenses: 75, investments: 150, grand_total: 225 });
    expect(await expenses.getMonthlyOutflowTotals('2026-12')).toEqual({ expenses: 25, investments: 300, grand_total: 325 });
    expect(await expenses.getExpenseSourceTotalsByMonth('2026-11')).toEqual({ salary: 100, amazon_pay: 125 });
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(50);
    await expenses.deleteExpense(sip);
    expect((await wallet.getAmazonPayBalance()).remaining).toBe(350);
    expect(await expenses.getMonthlyOutflowTotals('2026-12')).toEqual({ expenses: 25, investments: 0, grand_total: 25 });
    expect(await expenses.getMonthlyOutflowTotals('2027-01')).toEqual({ expenses: 0, investments: 0, grand_total: 0 });
  });

  it('upserts one budget per month and rejects invalid data', async () => {
    const budgets = await import('../src/database/budgetRepository');
    expect(await budgets.getBudgetByMonth('2026-11')).toBeNull();
    await budgets.upsertMonthlyBudget('2026-11', 50000);
    await budgets.upsertMonthlyBudget('2026-11', 65000.50);
    expect(await budgets.getAllBudgets()).toHaveLength(1);
    expect((await budgets.getBudgetByMonth('2026-11'))?.salary_amount).toBe(65000.50);
    await expect(budgets.upsertMonthlyBudget('2026-13', 100)).rejects.toThrow();
    await expect(budgets.upsertMonthlyBudget('2026-11', 0)).rejects.toThrow();
    await expect(budgets.upsertMonthlyBudget('2026-11', -10)).rejects.toThrow();
  });

  it('creates, groups, moves, edits and deletes expenses with linked-category protection', async () => {
    const categories = await import('../src/database/categoryRepository');
    const expenses = await import('../src/database/expenseRepository');
    const category_id = await categories.addCategory('Lunch');
    const id = await expenses.addExpense({ category_id, amount: 0.10, expense_date: '2026-11-01', note: "It's local" });
    const second = await expenses.addExpense({ category_id, amount: 0.20, expense_date: '2026-11-02' });
    expect(await expenses.getTotalExpensesByMonth('2026-11')).toBe(0.30);
    expect((await expenses.getExpensesByMonth('2026-11'))[0].id).toBe(second);
    expect((await expenses.getExpensesGroupedByCategory('2026-11'))[0].total).toBe(0.30);
    expect(await categories.categoryHasExpenses(category_id)).toBe(true);
    await expect(categories.deleteCategory(category_id)).rejects.toThrow('linked');
    await expenses.updateExpense(id, { category_id, amount: 200, expense_date: '2026-12-01', note: '' });
    const moved = await expenses.getExpenseById(id);
    expect(moved?.month_key).toBe('2026-12');
    expect(moved?.note).toBeNull();
    expect(await expenses.getTotalExpensesByMonth('2026-11')).toBe(0.20);
    await expenses.deleteExpense(id);
    await expenses.deleteExpense(second);
    await categories.deleteCategory(category_id);
    expect(await expenses.getExpenseById(id)).toBeNull();
    expect(await expenses.getExpensesGroupedByCategory('2026-11')).toEqual([]);
  });

  it('rejects orphan categories, impossible dates and nonpositive amounts', async () => {
    const expenses = await import('../src/database/expenseRepository');
    const base = { category_id: 1, amount: 100, expense_date: '2026-11-01' };
    await expect(expenses.addExpense({ ...base, category_id: 999 })).rejects.toThrow();
    await expect(expenses.addExpense({ ...base, expense_date: '2026-02-30' })).rejects.toThrow();
    await expect(expenses.addExpense({ ...base, amount: 0 })).rejects.toThrow();
    await expect(expenses.addExpense({ ...base, amount: -1 })).rejects.toThrow();
    await expect(expenses.addExpense({ ...base, amount: 1.001 })).rejects.toThrow();
    expect(await expenses.getExpensesByMonth('2026-11')).toEqual([]);
  });

  it('keeps concurrent writes outside a failed transaction and recovers its queue', async () => {
    const { getDatabase } = await import('../src/database/database');
    const categories = await import('../src/database/categoryRepository');
    const db = await getDatabase();
    let entered!: () => void;
    let release!: () => void;
    const started = new Promise<void>((resolve) => { entered = resolve; });
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const transaction = db.withExclusiveTransactionAsync(async (tx) => {
      await tx.runAsync('INSERT INTO categories (name, is_default, created_at) VALUES (?, 0, ?)', 'TEST rollback', '2026-11-30');
      entered();
      await gate;
      throw new Error('TEST rollback');
    });
    const failure = expect(transaction).rejects.toThrow('TEST rollback');
    await started;
    if (os === 'web') {
      const write = categories.addCategory('TEST independent');
      release();
      await failure;
      await write;
      const names = (await categories.getAllCategories()).map((row) => row.name);
      expect(names).toContain('TEST independent');
      expect(names).not.toContain('TEST rollback');
    } else {
      // Node's single-connection adapter cannot emulate native exclusive connections.
      release();
      await failure;
      await categories.addCategory('TEST independent');
    }
  });
});
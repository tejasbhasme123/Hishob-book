import type { SQLiteDatabase } from 'expo-sqlite';
import { amountSchema, walletBalanceSchema } from '../utils/validation';
import { getDatabase } from './database';

export interface WalletBalance {
  credits: number;
  spent: number;
  remaining: number;
  entries: number;
}

async function readBalance(db: Pick<SQLiteDatabase, 'getFirstAsync'>): Promise<WalletBalance> {
  const row = await db.getFirstAsync<{ credits: number; spent: number; entries: number }>(`SELECT
    COALESCE((SELECT ROUND(SUM(amount), 2) FROM amazon_pay_credits), 0) AS credits,
    COALESCE((SELECT ROUND(SUM(amount), 2) FROM expenses WHERE payment_source = 'amazon_pay'), 0) AS spent,
    (SELECT COUNT(*) FROM amazon_pay_credits) AS entries`);
  const values = row ?? { credits: 0, spent: 0, entries: 0 };
  return { ...values, remaining: Math.round((values.credits - values.spent) * 100) / 100 };
}

// No month filter: expenses are the debit ledger, so edits/deletes need no compensating writes.
export async function getAmazonPayBalance(): Promise<WalletBalance> {
  return readBalance(await getDatabase());
}

export async function addAmazonPayMoney(amount: number): Promise<void> {
  amountSchema.parse(amount);
  const db = await getDatabase();
  await db.runAsync('INSERT INTO amazon_pay_credits (amount, kind, created_at) VALUES (?, ?, ?)',
    Math.round(amount * 100) / 100, 'topup', new Date().toISOString());
}

// Set the balance available NOW, not an opening balance before historical spending.
// Read + adjustment share a transaction to avoid races with expenses or another correction.
export async function setAmazonPayBalance(desired: number): Promise<void> {
  walletBalanceSchema.parse(desired);
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const current = await readBalance(tx);
    const adjustment = Math.round((desired - current.remaining) * 100) / 100;
    await tx.runAsync('INSERT INTO amazon_pay_credits (amount, kind, created_at) VALUES (?, ?, ?)',
      adjustment, 'adjustment', new Date().toISOString());
  });
}
import type { Category, CategoryType } from '../types';
import { categoryNameSchema, categoryTypeSchema } from '../utils/validation';
import { getDatabase } from './database';

export async function getAllCategories(): Promise<Category[]> {
  const db = await getDatabase();
  return db.getAllAsync<Category>('SELECT * FROM categories ORDER BY is_default DESC, name COLLATE NOCASE');
}

export async function addCategory(name: string, type: CategoryType = 'expense'): Promise<number> {
  const clean = categoryNameSchema.parse(name);
  const cleanType = categoryTypeSchema.parse(type);
  const db = await getDatabase();
  try {
    const result = await db.runAsync('INSERT INTO categories (name, type, is_default, created_at) VALUES (?, ?, ?, ?)', clean, cleanType, 0, new Date().toISOString());
    return result.lastInsertRowId;
  } catch (error) {
    if (String(error).includes('UNIQUE')) throw new Error('A category with this name already exists.');
    throw error;
  }
}

export async function updateCategory(id: number, name: string, type?: CategoryType, confirmReclassification = false): Promise<void> {
  const clean = categoryNameSchema.parse(name);
  const cleanType = type === undefined ? undefined : categoryTypeSchema.parse(type);
  const db = await getDatabase();
  try {
    await db.withExclusiveTransactionAsync(async (transaction) => {
      const current = await transaction.getFirstAsync<Category>('SELECT * FROM categories WHERE id = ?', id);
      if (!current) throw new Error('Category not found.');
      const nextType = cleanType ?? current.type;
      if (nextType !== current.type && !confirmReclassification) {
        const linked = await transaction.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM expenses WHERE category_id = ?', id);
        if (linked?.count) throw new Error('Confirm reclassification: changing this type reclassifies all past transactions in this category.');
      }
      await transaction.runAsync('UPDATE categories SET name = ?, type = ? WHERE id = ?', clean, nextType, id);
    });
  } catch (error) {
    if (String(error).includes('UNIQUE')) throw new Error('A category with this name already exists.');
    throw error;
  }
}

export async function categoryHasExpenses(id: number): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ linked: number }>('SELECT EXISTS(SELECT 1 FROM expenses WHERE category_id = ?) AS linked', id);
  return row?.linked === 1;
}

export async function deleteCategory(id: number): Promise<void> {
  const db = await getDatabase();
  // Check and mutation share one transaction; foreign keys are a second line of defense.
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const category = await transaction.getFirstAsync<Category>('SELECT * FROM categories WHERE id = ?', id);
    if (!category) throw new Error('Category not found.');
    if (category.is_default) throw new Error('Default categories cannot be deleted.');
    const linked = await transaction.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM expenses WHERE category_id = ?', id);
    if (linked?.count) throw new Error('This category has linked transactions and cannot be deleted.');
    await transaction.runAsync('DELETE FROM categories WHERE id = ?', id);
  });
}
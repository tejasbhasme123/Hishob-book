import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

// Web has one connection and no exclusive transactions. Serialize complete
// repository queries AND transactions so unrelated writes cannot join a rollback.
// Transaction callbacks use the raw connection, never the queued facade.
export function browserConnection(db: SQLiteDatabase): SQLiteDatabase {
  if (Platform.OS !== 'web') return db;
  let pending: Promise<unknown> = Promise.resolve();
  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.catch(() => undefined);
    return result;
  }
  const queries = new Set(['execAsync', 'runAsync', 'getFirstAsync', 'getAllAsync', 'closeAsync']);
  return new Proxy(db, {
    get(target, property, receiver) {
      if (property === 'withExclusiveTransactionAsync') {
        return (task: (transaction: SQLiteDatabase) => Promise<void>) =>
          enqueue(() => target.withTransactionAsync(() => task(target)));
      }
      const value = Reflect.get(target, property, receiver);
      if (typeof property === 'string' && queries.has(property)) {
        return (...args: unknown[]) => enqueue(async () => Reflect.apply(value, target, args));
      }
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}
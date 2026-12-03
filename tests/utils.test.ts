import { describe, expect, it } from 'vitest';
import { calculateExpensePercentage, calculateRemainingBalance, toBarChartData, toPieChartData } from '../src/utils/calculations';
import { formatCurrency } from '../src/utils/currency';
import { getCurrentMonthKey, getMonthLabel, isValidDateKey, isValidMonthKey, shiftMonth } from '../src/utils/date';

describe('financial and calendar utilities', () => {
  it('formats rupees and computes negative balances precisely', () => {
    expect(formatCurrency(1250)).toBe('Rs. 1,250.00');
    expect(calculateRemainingBalance(1000, 1200)).toBe(-200);
    expect(calculateRemainingBalance(0.3, 0.2)).toBe(0.1);
    expect(calculateExpensePercentage(100, 0)).toBe(0);
    expect(calculateExpensePercentage(1200, 1000)).toBe(120);
  });
  it('validates calendar dates and crosses year boundaries', () => {
    expect(isValidDateKey('2024-02-29')).toBe(true);
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2100-02-29')).toBe(false);
    expect(isValidDateKey('2026-04-31')).toBe(false);
    expect(isValidMonthKey('2026-13')).toBe(false);
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(getMonthLabel('2026-11')).toBe('November 2026');
    expect(getCurrentMonthKey(new Date(2026, 10, 30))).toBe('2026-11');
  });
  it('returns safe empty chart data', () => {
    expect(toPieChartData([])).toEqual([]);
    expect(toBarChartData([])).toEqual({ labels: [], datasets: [{ data: [] }] });
    expect(toPieChartData([{ category_id: 1, category_name: 'Other', total: 0 }])).toEqual([]);
  });
});
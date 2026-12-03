import type { CategoryExpenseTotal } from '../types';

export const chartColors = ['#236B59', '#D18B43', '#6486B8', '#A56891', '#6C9A73', '#CF6C58', '#8E86B0', '#7EADB0', '#BCAC65', '#7C8798', '#B2775C', '#5C8465'];

export function calculateRemainingBalance(salary: number, expenses: number): number {
  return Math.round((salary - expenses) * 100) / 100;
}

export function calculateExpensePercentage(expenses: number, salary: number): number {
  return salary > 0 ? (expenses / salary) * 100 : 0;
}

export function toPieChartData(totals: CategoryExpenseTotal[], palette = chartColors, legendColor = '#33443C') {
  return totals.filter((item) => item.total > 0).map((item, index) => ({
    name: item.category_name,
    amount: item.total,
    color: palette[index % palette.length],
    legendFontColor: legendColor,
    legendFontSize: 12,
  }));
}

export function toBarChartData(totals: CategoryExpenseTotal[]) {
  const nonzero = totals.filter((item) => item.total > 0);
  return { labels: nonzero.map((item) => item.category_name), datasets: [{ data: nonzero.map((item) => item.total) }] };
}
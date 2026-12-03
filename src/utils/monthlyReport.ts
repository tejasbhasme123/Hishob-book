import type { ExpenseWithCategory, MonthlyOutflowTotals, PaymentSource } from '../types';
import { formatCurrency } from './currency';
import { formatDate, getMonthLabel } from './date';

export type MonthlyReport = {
  monthKey: string;
  expenses: ExpenseWithCategory[];
  total: MonthlyOutflowTotals;
  sources: { salary: number; amazon_pay: number };
};

function safeCsvText(value: string): string {
  const safe = /^[\t\r\n ]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function createMonthlyReportCsv(report: MonthlyReport): string {
  const { expenses, total, sources } = report;
  const rows = [
    ['Monthly summary', 'Amount (Rs.)'],
    ['Report month', getMonthLabel(report.monthKey)],
    ['Total monthly outflow', total.grand_total.toFixed(2)],
    ['Expenses', total.expenses.toFixed(2)],
    ['Investments', total.investments.toFixed(2)],
    ['Salary outflow', sources.salary.toFixed(2)],
    ['Amazon Pay outflow', sources.amazon_pay.toFixed(2)],
    [],
    ['Date', 'Category', 'Type', 'Payment Source', 'Amount', 'Note'],
    ...expenses.map((expense) => [
      expense.expense_date,
      expense.category_name,
      expense.category_type === 'investment' ? 'Investment' : 'Expense',
      sourceLabel(expense.payment_source),
      expense.amount.toFixed(2),
      expense.note ?? '',
    ]),
  ];
  return `\uFEFF${rows.map((row) => row.map(safeCsvText).join(',')).join('\r\n')}\r\n`;
}

export function createMonthlyReportHtml(report: MonthlyReport): string {
  const { monthKey, expenses, total, sources } = report;
  const tableRows = expenses.length ? expenses.map((expense) => `<tr>
    <td>${escapeHtml(formatDate(expense.expense_date))}</td>
    <td>${escapeHtml(expense.category_name)}</td>
    <td>${expense.category_type === 'investment' ? 'Investment' : 'Expense'}</td>
    <td>${sourceLabel(expense.payment_source)}</td>
    <td class="amount">${escapeHtml(formatCurrency(expense.amount))}</td>
    <td>${escapeHtml(expense.note ?? '')}</td>
  </tr>`).join('') : '<tr><td colspan="6" class="empty">No transactions recorded for this month.</td></tr>';

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hishob Book · ${escapeHtml(getMonthLabel(monthKey))}</title>
<style>
  @page { size: landscape; margin: 14mm; }
  body { color: #17231d; font: 12px Arial, sans-serif; margin: 0; }
  h1 { margin: 0 0 4px; font-size: 24px; } .subtitle { color: #53645a; margin: 0 0 18px; }
  .summary { border-collapse: collapse; margin-bottom: 20px; width: 100%; }
  .summary td { border: 1px solid #d5ded8; padding: 8px; } .summary td:first-child { font-weight: 700; width: 25%; }
  h2 { font-size: 16px; margin: 18px 0 8px; }
  table.transactions { border-collapse: collapse; table-layout: fixed; width: 100%; }
  .transactions th, .transactions td { border: 1px solid #d5ded8; padding: 6px; text-align: left; overflow-wrap: anywhere; }
  .transactions th { background: #edf4ef; } .transactions thead { display: table-header-group; }
  .transactions tr { page-break-inside: avoid; break-inside: avoid; } .transactions th:nth-child(1) { width: 11%; }
  .transactions th:nth-child(2) { width: 16%; } .transactions th:nth-child(3) { width: 10%; }
  .transactions th:nth-child(4) { width: 14%; } .transactions th:nth-child(5) { width: 15%; }
  .transactions th:nth-child(6) { width: 34%; } .amount { text-align: right !important; white-space: nowrap; }
  .empty { color: #53645a; text-align: center !important; }
</style></head><body>
  <h1>Hishob Book report</h1><p class="subtitle">${escapeHtml(getMonthLabel(monthKey))} · ${expenses.length} transaction${expenses.length === 1 ? '' : 's'}</p>
  <table class="summary"><tbody>
    <tr><td>Total monthly outflow</td><td>${escapeHtml(formatCurrency(total.grand_total))}</td></tr>
    <tr><td>Expenses</td><td>${escapeHtml(formatCurrency(total.expenses))}</td></tr>
    <tr><td>Investments</td><td>${escapeHtml(formatCurrency(total.investments))}</td></tr>
    <tr><td>Salary outflow</td><td>${escapeHtml(formatCurrency(sources.salary))}</td></tr>
    <tr><td>Amazon Pay outflow</td><td>${escapeHtml(formatCurrency(sources.amazon_pay))}</td></tr>
  </tbody></table>
  <h2>Transactions</h2>
  <table class="transactions"><thead><tr><th>Date</th><th>Category</th><th>Type</th><th>Payment source</th><th>Amount</th><th>Note</th></tr></thead><tbody>${tableRows}</tbody></table>
</body></html>`;
}

function sourceLabel(source: PaymentSource): string {
  return source === 'amazon_pay' ? 'Amazon Pay' : 'Salary';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}
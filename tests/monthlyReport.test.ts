import { describe, expect, it } from 'vitest';
import type { ExpenseWithCategory } from '../src/types';
import { createMonthlyReportCsv, createMonthlyReportHtml } from '../src/utils/monthlyReport';

const expense = (overrides: Partial<ExpenseWithCategory> = {}): ExpenseWithCategory => ({
  id: 1, category_id: 1, amount: 125.5, payment_source: 'amazon_pay', expense_date: '2026-11-05', month_key: '2026-11',
  note: 'Lunch, "team"', created_at: '', updated_at: '', category_name: 'Food', category_type: 'expense', ...overrides,
});

describe('monthly report exports', () => {
  it('creates an Excel-compatible CSV with a stable header, correct values and escaped commas and quotes', () => {
    const csv = createMonthlyReportCsv({
      monthKey: '2026-11', expenses: [expense()],
      total: { expenses: 125.5, investments: 0, grand_total: 125.5 },
      sources: { salary: 0, amazon_pay: 125.5 },
    });
    expect(csv).toBe('\uFEFF"Monthly summary","Amount (Rs.)"\r\n"Report month","November 2026"\r\n"Total monthly outflow","125.50"\r\n"Expenses","125.50"\r\n"Investments","0.00"\r\n"Salary outflow","0.00"\r\n"Amazon Pay outflow","125.50"\r\n\r\n"Date","Category","Type","Payment Source","Amount","Note"\r\n"2026-11-05","Food","Expense","Amazon Pay","125.50","Lunch, ""team"""\r\n');
  });

  it('guards spreadsheet formula cells and includes summary for an empty month', () => {
    const report = {
      monthKey: '2026-11', expenses: [],
      total: { expenses: 0, investments: 0, grand_total: 0 },
      sources: { salary: 0, amazon_pay: 0 },
    };
    expect(createMonthlyReportCsv({ ...report, expenses: [expense({ note: '=HYPERLINK("bad")' })] })).toContain('"\'=HYPERLINK(""bad"")"');
    expect(createMonthlyReportCsv(report)).toContain('"Date","Category","Type","Payment Source","Amount","Note"\r\n');
    expect(createMonthlyReportCsv(report)).toContain('"Total monthly outflow","0.00"');
  });

  it('prints the selected month summary and every transaction while escaping user text', () => {
    const html = createMonthlyReportHtml({
      monthKey: '2026-11', expenses: [expense({ category_name: '<img src=x>', note: '<script>alert(1)</script>' })],
      total: { expenses: 125.5, investments: 0, grand_total: 125.5 }, sources: { salary: 0, amazon_pay: 125.5 },
    });
    expect(html).toContain('November 2026');
    expect(html).toContain('Total monthly outflow');
    expect(html).toContain('Salary outflow');
    expect(html).toContain('Amazon Pay outflow');
    expect(html).toContain('05 Nov 2026');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert');
  });

  it('keeps long transaction lists intact for multi-page PDF printing', () => {
    const expenses = Array.from({ length: 60 }, (_, index) => expense({
      id: index + 1,
      note: `Row ${index + 1}`,
    }));
    const html = createMonthlyReportHtml({
      monthKey: '2026-11', expenses,
      total: { expenses: 7530, investments: 0, grand_total: 7530 },
      sources: { salary: 7530, amazon_pay: 0 },
    });
    expect((html.match(/class="amount"/g) ?? [])).toHaveLength(60);
    expect(html).toContain('Row 60');
    expect(html).toContain('page-break-inside: avoid');
    expect(html).toContain('display: table-header-group');
  });
});
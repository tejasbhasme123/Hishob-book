import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExpenseWithCategory } from '../src/types';

const state = vi.hoisted(() => ({
  budget: { salary_amount: 1000 } as { salary_amount: number } | null,
  salary: 300,
  wallet: 350,
  expenses: [] as ExpenseWithCategory[],
}));

vi.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  Text: ({ children }: { children: ReactNode }) => createElement('span', null, children),
}));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../src/theme', () => ({ useTheme: () => ({ colors: {}, styles: {} }) }));
vi.mock('../src/hooks/SelectedMonth', () => ({ useSelectedMonth: () => ({ selectedMonth: '2026-11' }) }));
vi.mock('../src/hooks/useFocusData', () => ({ useFocusData: () => ({
  data: { budget: state.budget, total: { expenses: 150, investments: 275, grand_total: 425 },
    expenses: state.expenses, sources: { salary: state.salary, amazon_pay: 125 }, wallet: { remaining: state.wallet } },
  loading: false, error: null, reload: vi.fn(),
}) }));
vi.mock('../src/database/budgetRepository', () => ({ getBudgetByMonth: vi.fn() }));
vi.mock('../src/database/walletRepository', () => ({ getAmazonPayBalance: vi.fn() }));
vi.mock('../src/database/expenseRepository', () => ({
  getExpensesByMonth: vi.fn(), getMonthlyOutflowTotals: vi.fn(), getExpenseSourceTotalsByMonth: vi.fn(),
}));
vi.mock('../src/components/Screen', () => ({
  Screen: ({ children }: { children: ReactNode }) => createElement('main', null, children), LoadState: () => null,
}));
vi.mock('../src/components/MonthSelector', () => ({ MonthSelector: () => null }));
vi.mock('../src/components/EmptyState', () => ({ EmptyState: () => createElement('p', null, 'No transactions') }));
vi.mock('../src/components/Button', () => ({ Button: ({ title }: { title: string }) => createElement('button', null, title) }));
vi.mock('../src/components/ExpenseListItem', () => ({ ExpenseListItem: ({ expense, compact }: { expense: ExpenseWithCategory; compact?: boolean }) =>
  createElement('div', { 'data-recent-id': expense.id, 'data-compact': compact }, expense.note) }));
vi.mock('../src/components/SummaryCard', async (importOriginal) => {
  const { SummaryCard } = await importOriginal<typeof import('../src/components/SummaryCard')>();
  return { SummaryCard: (props: Parameters<typeof SummaryCard>[0]) => createElement('section', { 'data-summary-card': props.title }, createElement(SummaryCard, props)) };
});

import Dashboard from '../app/index';

beforeEach(() => { state.budget = { salary_amount: 1000 }; state.salary = 300; state.wallet = 350; state.expenses = []; });

describe('compact dashboard contract', () => {
  it('keeps only five recent rows in the original non-compact variant', () => {
    state.expenses = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, note: `TEST recent ${index + 1}` } as ExpenseWithCategory));
    const html = renderToStaticMarkup(createElement(Dashboard));
    expect(html.match(/data-recent-id=/g)).toHaveLength(5);
    expect(html).toContain('TEST recent 5');
    expect(html).not.toContain('TEST recent 6');
    expect(html).not.toContain('data-compact=');
  });

  it('renders only three main cards, with salary baseline and classified totals inside', () => {
    const html = renderToStaticMarkup(createElement(Dashboard));
    expect(html.match(/data-summary-card=/g)).toHaveLength(3);
    const cards = [...html.matchAll(/<section[^>]*>(.*?)<\/section>/g)].map((match) => match[1]);
    expect(cards[0]).toContain('Salary remaining');
    expect(cards[0]).toContain('700.00');
    expect(cards[0]).toContain('Monthly salary: Rs. 1,000.00');
    expect(cards[0].indexOf('700.00')).toBeLessThan(cards[0].indexOf('Monthly salary:'));
    expect(cards[1]).toContain('Amazon Pay balance · carries across months');
    expect(cards[1]).toContain('350.00');
    expect(cards[2]).toContain('Total outflow');
    expect(cards[2]).toContain('425.00');
    expect(cards[2]).toContain('Expenses');
    expect(cards[2]).toContain('150.00');
    expect(cards[2]).toContain('Investments');
    expect(cards[2]).toContain('275.00');
    expect(html).toContain('Recent transactions');
    expect(html).not.toContain('All expenses');
  });

  it('keeps three main cards without a budget, without a false remaining amount', () => {
    state.budget = null;
    const html = renderToStaticMarkup(createElement(Dashboard));
    expect(html.match(/data-summary-card=/g)).toHaveLength(3);
    expect(html).toContain('Not set');
    expect(html).toContain('Set a monthly salary / budget');
  });

  it('shows negative source balances as inline warnings, not extra summary cards', () => {
    state.salary = 1200;
    state.wallet = -20;
    const html = renderToStaticMarkup(createElement(Dashboard));
    expect(html.match(/data-summary-card=/g)).toHaveLength(3);
    expect(html).toContain('exceeded this month');
    expect(html).toContain('Amazon Pay is below zero');
  });
});
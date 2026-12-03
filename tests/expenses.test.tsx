import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExpensePage } from '../src/database/expenseRepository';
import type { ExpenseWithCategory } from '../src/types';

const state = vi.hoisted(() => ({ data: null as ExpensePage | null, loading: false, error: null as string | null }));
vi.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  Text: ({ children }: { children: ReactNode }) => createElement('span', null, children),
  RefreshControl: () => null,
  FlatList: ({ data, renderItem, ListHeaderComponent, ListFooterComponent, ListEmptyComponent }: {
    data: ExpenseWithCategory[]; renderItem: (args: { item: ExpenseWithCategory }) => ReactNode;
    ListHeaderComponent: ReactNode; ListFooterComponent: ReactNode; ListEmptyComponent: ReactNode;
  }) => createElement('div', null, ListHeaderComponent, data.map((item) => createElement('div', { key: item.id }, renderItem({ item }))), !data.length && ListEmptyComponent, ListFooterComponent),
}));
vi.mock('expo-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../src/theme', () => ({ useTheme: () => ({ colors: {}, styles: {} }) }));
vi.mock('../src/hooks/SelectedMonth', () => ({ useSelectedMonth: () => ({ selectedMonth: '2026-11' }) }));
vi.mock('../src/hooks/useFocusData', () => ({ useFocusData: () => ({ ...state, reload: vi.fn() }) }));
vi.mock('../src/components/Screen', () => ({
  Screen: ({ children }: { children: ReactNode }) => createElement('main', null, children),
  LoadState: ({ error }: { error: string | null }) => error && createElement('button', null, 'Retry'),
}));
vi.mock('../src/components/MonthSelector', () => ({ MonthSelector: () => null }));
vi.mock('../src/components/Button', () => ({ Button: ({ title, disabled, accessibilityLabel }: { title: string; disabled?: boolean; accessibilityLabel?: string }) => createElement('button', { disabled, 'aria-label': accessibilityLabel }, title) }));
vi.mock('../src/components/EmptyState', () => ({ EmptyState: () => createElement('p', null, 'No transactions this month') }));
vi.mock('../src/components/ExpenseListItem', () => ({ ExpenseListItem: ({ compact }: { compact?: boolean }) => createElement('div', { 'data-compact': compact }, 'TEST transaction') }));
vi.mock('../src/database/expenseRepository', () => ({ EXPENSE_PAGE_SIZE: 20, getExpensesPageByMonth: vi.fn(), deleteExpense: vi.fn() }));

import ExpensesScreen from '../app/expenses';
const render = () => renderToStaticMarkup(createElement(ExpensesScreen));

beforeEach(() => { state.data = { items: [{ id: 1 } as ExpenseWithCategory], total: 85, page: 1, pageCount: 5 }; state.loading = false; state.error = null; });

describe('All transactions pagination presentation', () => {
  it('shows range and page labels, compact rows and controls at both ends', () => {
    const html = render();
    expect(html.match(/1–20 of 85/g)).toHaveLength(2);
    expect(html.match(/Page 1 of 5/g)).toHaveLength(2);
    expect(html).toContain('data-compact="true"');
    expect(html.match(/disabled="" aria-label="Previous page of transactions"/g)).toHaveLength(2);
    expect(html).not.toContain('disabled="" aria-label="Next page of transactions"');
  });
  it('shows a partial last page and disables Next', () => {
    state.data = { ...state.data!, page: 5 };
    const html = render();
    expect(html).toContain('81–85 of 85');
    expect(html).toContain('Page 5 of 5');
    expect(html).toContain('disabled="" aria-label="Next page of transactions"');
    expect(html).not.toContain('disabled="" aria-label="Previous page of transactions"');
  });
  it('shows zero without an inverted range and disables both boundaries', () => {
    state.data = { items: [], total: 0, page: 1, pageCount: 1 };
    const html = render();
    expect(html).toContain('0 transactions');
    expect(html).toContain('No transactions this month');
    expect(html).not.toContain('1–0');
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
  it('disables page actions while loading and preserves retry instead of empty state on failure', () => {
    state.data = null; state.loading = true;
    expect(render().match(/disabled=""/g)).toHaveLength(2);
    expect(render()).not.toContain('No transactions this month');
    state.loading = false; state.error = 'TEST load failure';
    expect(render()).toContain('Retry');
    expect(render()).not.toContain('No transactions this month');
  });
});
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExpenseWithCategory } from '../src/types';

const state = vi.hoisted(() => ({
  colors: { border: '#ccc', green: '#064', danger: '#a00' },
  actions: [] as { label: string; disabled: boolean; onPress: () => void; style: { minWidth: number; minHeight: number } }[],
}));
vi.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  Text: ({ children }: { children: ReactNode }) => createElement('span', null, children),
  Pressable: ({ children, accessibilityLabel, disabled, onPress, style }: {
    children: ReactNode; accessibilityLabel: string; disabled: boolean; onPress: () => void;
    style: (state: { pressed: boolean }) => { minWidth: number; minHeight: number };
  }) => {
    state.actions.push({ label: accessibilityLabel, disabled, onPress, style: style({ pressed: false }) });
    return createElement('button', { 'aria-label': accessibilityLabel, disabled }, children);
  },
}));
vi.mock('../src/theme', () => ({ useTheme: () => ({ colors: state.colors, styles: {} }) }));
vi.mock('../src/components/Button', () => ({ Button: ({ title }: { title: string }) => createElement('button', { 'data-original-button': true }, title) }));
import { ExpenseListItem } from '../src/components/ExpenseListItem';

const expense = { id: 1, category_name: 'TEST shares', category_type: 'investment', payment_source: 'amazon_pay', expense_date: '2026-11-20', amount: 12.5, note: 'TEST preserved note' } as ExpenseWithCategory;
beforeEach(() => { state.actions = []; });

describe('compact transaction row', () => {
  it.each(['light', 'dark'])('preserves all details and accessible 44-point edit/delete targets in %s', (theme) => {
    state.colors = theme === 'dark' ? { border: '#333', green: '#8fa', danger: '#faa' } : { border: '#ccc', green: '#064', danger: '#a00' };
    const onEdit = vi.fn(); const onDelete = vi.fn();
    const html = renderToStaticMarkup(createElement(ExpenseListItem, { expense, compact: true, onEdit, onDelete }));
    for (const text of ['TEST shares', '12.50', '20 Nov 2026', 'Investment', 'Amazon Pay', 'TEST preserved note']) expect(html).toContain(text);
    expect(state.actions.map((action) => action.label)).toEqual(['Edit TEST shares transaction from 20 Nov 2026', 'Delete TEST shares transaction from 20 Nov 2026']);
    for (const action of state.actions) {
      expect(action.style.minHeight).toBeGreaterThanOrEqual(44);
      expect(action.style.minWidth).toBeGreaterThanOrEqual(44);
      action.onPress();
    }
    expect(onEdit).toHaveBeenCalledOnce(); expect(onDelete).toHaveBeenCalledOnce();
  });

  it('keeps expense/Salary labels, optional notes/deletion and disabled actions', () => {
    const html = renderToStaticMarkup(createElement(ExpenseListItem, {
      expense: { ...expense, category_type: 'expense', payment_source: 'salary', note: null }, compact: true, disabled: true, onEdit: vi.fn(),
    }));
    expect(html).toContain('Expense'); expect(html).toContain('Salary');
    expect(html).not.toContain('TEST preserved note'); expect(html).not.toContain('Delete');
    expect(state.actions).toHaveLength(1); expect(state.actions[0].disabled).toBe(true);
  });

  it('retains the original dashboard card variant by default', () => {
    const html = renderToStaticMarkup(createElement(ExpenseListItem, { expense, onEdit: vi.fn() }));
    expect(html).toContain('data-original-button="true"');
    expect(state.actions).toHaveLength(0);
  });
});
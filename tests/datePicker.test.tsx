import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCalendarDays, getMonthDateBounds, isValidDateKey } from '../src/utils/date';
import { darkColors, lightColors } from '../src/theme/palettes';

const state = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0, dark: false,
  actions: [] as { accessibilityLabel: string; disabled?: boolean; accessibilityState?: { selected?: boolean }; onPress: () => void }[],
  onRequestClose: undefined as undefined | (() => void),
  onKeyDown: undefined as undefined | ((event: { nativeEvent: { key: string }; stopPropagation: () => void }) => void),
}));
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState: (initial: unknown) => {
    const index = state.cursor++;
    if (!(index in state.slots)) state.slots[index] = initial;
    return [state.slots[index], (value: unknown) => { state.slots[index] = value; }];
  },
}));
vi.mock('react-native', () => ({
  Platform: { OS: 'web' }, StyleSheet: { create: (styles: unknown) => styles },
  View: ({ children, onKeyDown }: { children: ReactNode; onKeyDown?: typeof state.onKeyDown }) => {
    if (onKeyDown) state.onKeyDown = onKeyDown;
    return createElement('div', null, children);
  },
  ScrollView: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  Text: ({ children, style }: { children: ReactNode; style: object }) => createElement('span', { 'data-style': JSON.stringify(style) }, children),
  Pressable: (props: (typeof state.actions)[number] & { children: ReactNode }) => {
    state.actions.push(props);
    return createElement('button', { 'aria-label': props.accessibilityLabel, disabled: props.disabled }, props.children);
  },
  Modal: ({ children, onRequestClose }: { children: ReactNode; onRequestClose: () => void }) => {
    state.onRequestClose = onRequestClose;
    return createElement('div', { role: 'dialog' }, children);
  },
}));
vi.mock('../src/theme', () => ({ useTheme: () => ({ colors: state.dark ? darkColors : lightColors, styles: {} }) }));
import { DatePicker } from '../src/components/DatePicker';

function render(props: Parameters<typeof DatePicker>[0]) {
  state.cursor = 0; state.actions = []; state.onKeyDown = undefined; state.onRequestClose = undefined;
  return renderToStaticMarkup(createElement(DatePicker, props));
}
function press(label: string) {
  const action = state.actions.find((item) => item.accessibilityLabel === label);
  expect(action, label).toBeDefined();
  expect(action?.disabled).not.toBe(true);
  action!.onPress();
}
beforeEach(() => { state.slots = []; state.dark = false; });

describe('local calendar dates', () => {
  it.each([
    ['2024-02', 29, 4], ['2025-02', 28, 6], ['1900-02', 28, 4], ['2000-02', 29, 2],
    ['2026-11', 30, 0], ['2026-12', 31, 2], ['2027-01', 31, 5], ['0001-01', 31, 1], ['9999-12', 31, 3],
  ])('builds valid whole weeks in %s without timezone conversion', (month, count, weekday) => {
    const days = getCalendarDays(month);
    const dates = days.filter((day): day is string => day !== null);
    expect(days.length % 7).toBe(0);
    expect(days.indexOf(`${month}-01`)).toBe(weekday);
    expect(dates).toHaveLength(count);
    expect(new Set(dates).size).toBe(count);
    expect(dates.every((date) => isValidDateKey(date) && date.startsWith(`${month}-`))).toBe(true);
    expect(getMonthDateBounds(month)).toEqual({ first: `${month}-01`, last: `${month}-${count}` });
  });
  it('rejects invalid month keys', () => {
    for (const month of ['0000-01', '2026-13', '2026-2', 'invalid']) {
      expect(() => getCalendarDays(month)).toThrow('Invalid month');
    }
  });
});

describe('shared date picker', () => {
  it.each([false, true])('offers only the selected Add month and applies a tapped leap day (dark=%s)', (dark) => {
    state.dark = dark;
    const props = { value: '2024-02-01', restrictToMonth: '2024-02', onChange: vi.fn(), onBlur: vi.fn() };
    const closed = render(props);
    expect(closed).not.toContain('input');
    press('Transaction date, 01 Feb 2024, 2024-02-01');
    const html = render(props);
    expect(html).toContain('February 2024');
    expect(html).toContain(dark ? darkColors.onPrimary : lightColors.onPrimary);
    expect(state.actions.filter((action) => action.accessibilityLabel.startsWith('Choose '))).toHaveLength(29);
    expect(state.actions.some((action) => action.accessibilityLabel.includes('calendar month'))).toBe(false);
    expect(state.actions.find((action) => action.accessibilityLabel === 'Choose 01 Feb 2024')?.accessibilityState?.selected).toBe(true);
    press('Choose 29 Feb 2024');
    expect(props.onChange).toHaveBeenCalledExactlyOnceWith('2024-02-29');
    expect(props.onBlur).toHaveBeenCalledOnce();
    expect(render(props)).not.toContain('role="dialog"');
  });
  it.each(['Cancel', 'Back', 'Escape'])('%s closes without committing; reopening starts at the saved date', (action) => {
    const props = { value: '2026-12-31', onChange: vi.fn(), onBlur: vi.fn() };
    render(props); press('Transaction date, 31 Dec 2026, 2026-12-31'); render(props);
    press('Next calendar month');
    expect(render(props)).toContain('January 2027');
    if (action === 'Cancel') press('Cancel');
    if (action === 'Back') state.onRequestClose!();
    if (action === 'Escape') state.onKeyDown!({ nativeEvent: { key: 'Escape' }, stopPropagation: vi.fn() });
    expect(props.onChange).not.toHaveBeenCalled();
    expect(props.onBlur).toHaveBeenCalledOnce();
    expect(render(props)).not.toContain('role="dialog"');
    press('Transaction date, 31 Dec 2026, 2026-12-31');
    expect(render(props)).toContain('December 2026');
  });
  it('preserves Edit cross-year moves, both navigation directions and year limits', () => {
    const props = { value: '2026-12-31', onChange: vi.fn(), onBlur: vi.fn() };
    render(props); press('Transaction date, 31 Dec 2026, 2026-12-31'); render(props);
    press('Previous calendar month'); expect(render(props)).toContain('November 2026');
    press('Next calendar month'); render(props); press('Next calendar month'); render(props);
    press('Choose 01 Jan 2027');
    expect(props.onChange).toHaveBeenCalledWith('2027-01-01');
    for (const [value, label] of [['0001-01-01', 'Previous calendar month'], ['9999-12-31', 'Next calendar month']]) {
      state.slots = [];
      render({ ...props, value }); state.actions[0].onPress(); render({ ...props, value });
      expect(state.actions.find((action) => action.accessibilityLabel === label)?.disabled).toBe(true);
    }
  });
  it('disables the date trigger while saving', () => {
    render({ value: '2026-11-30', disabled: true, onChange: vi.fn(), onBlur: vi.fn() });
    expect(state.actions[0].disabled).toBe(true);
    expect(state.actions).toHaveLength(1);
  });
});
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { createElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ os: 'web', labels: [] as ReactElement<Record<string, unknown>>[] }));

vi.mock('react-native', () => ({
  Platform: { get OS() { return state.os; } },
  View: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  Text: ({ children }: { children: ReactNode }) => createElement('span', null, children),
  ScrollView: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  useWindowDimensions: () => ({ width: 800, fontScale: 1 }),
}));
vi.mock('../src/theme', () => ({
  useTheme: () => ({ colors: { card: '#fff', green: '#070', muted: '#444', border: '#ccc' }, styles: {} }),
}));
vi.mock('../src/components/CurrencyText', () => ({ CurrencyText: () => null }));
vi.mock('../src/components/EmptyState', () => ({ EmptyState: () => createElement('p', null, 'Empty chart') }));

vi.mock('react-native-chart-kit', async () => {
  // Exercise the INSTALLED label generators, not a copied implementation.
  // Chart-kit ships JSX in .js; transpile in memory only, without modifying dependencies.
  const require = createRequire(import.meta.url);
  const source = readFileSync(join(dirname(require.resolve('react-native-chart-kit')), 'shared/AbstractChart.js'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    fileName: 'AbstractChart.tsx',
    compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  type Label = ReactElement<Record<string, unknown>>;
  type Generator = new (props: unknown) => {
    renderHorizontalLabels(config: unknown): Label[];
    renderVerticalLabels(config: unknown): Label[];
  };
  const exports = {} as { default: Generator };
  runInNewContext(outputText, { exports, require: (id: string) => id === 'react-native-svg'
    ? { Text: 'text' } : require(id) });
  return {
    BarChart: (props: { width: number; height: number; chartConfig: { decimalPlaces: number; formatYLabel: (value: string) => string }; data: { labels: string[]; datasets: { data: number[] }[] } }) => {
      const chart = new exports.default(props);
      const config = { width: props.width, height: props.height, paddingTop: 16, paddingRight: 64,
        decimalPlaces: props.chartConfig.decimalPlaces, formatYLabel: props.chartConfig.formatYLabel };
      state.labels = [
        ...chart.renderHorizontalLabels({ ...config, count: 4, data: props.data.datasets[0].data }),
        ...chart.renderVerticalLabels({ ...config, labels: props.data.labels }),
      ];
      return null;
    },
  };
});

import { BarChartCard } from '../src/components/BarChartCard';

const totals = [
  { category_id: 1, category_name: 'TEST Groceries', total: 120 },
  { category_id: 2, category_name: 'TEST Transport', total: 80 },
];

beforeEach(() => { state.os = 'web'; state.labels = []; });

describe('bar chart SVG label compatibility', () => {
  it('removes only the unnecessary web pivots on both axes, preserving labels and coordinates', () => {
    renderToStaticMarkup(createElement(BarChartCard, { totals }));
    const web = state.labels.map(({ props }) => props);
    expect(web).toHaveLength(7);
    for (const props of web) {
      expect(props.origin).toBeUndefined();
      expect(props.originX).toBeUndefined();
      expect(props.originY).toBeUndefined();
      expect(props.rotation).toBe(0);
      expect(Number.isFinite(props.x)).toBe(true);
      expect(Number.isFinite(props.y)).toBe(true);
    }
    expect(web.map((props) => props.children)).toEqual(['0', '30', '60', '90', '120', '1. TEST Groc…', '2. TEST Tran…']);
    state.os = 'android';
    renderToStaticMarkup(createElement(BarChartCard, { totals }));
    expect(web).toEqual(state.labels.map(({ props }) => ({ ...props, origin: undefined })));
  });

  it.each(['android', 'ios'])('leaves chart-kit pivots unchanged on %s', (os) => {
    state.os = os;
    renderToStaticMarkup(createElement(BarChartCard, { totals }));
    expect(state.labels).toHaveLength(7);
    for (const { props } of state.labels) expect(props.origin).toBe(`${props.x}, ${props.y}`);
  });

  it('keeps empty data out of the chart', () => {
    expect(renderToStaticMarkup(createElement(BarChartCard, { totals: [] }))).toContain('Empty chart');
    expect(state.labels).toHaveLength(0);
  });
});
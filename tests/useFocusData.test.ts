import { beforeEach, describe, expect, it, vi } from 'vitest';

// Small hook-slot harness: exercise async ownership without a DOM or new deps.
// Focus/blur and rerenders are explicit; browser checks cover real React wiring.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, focus: () => (() => {}) }));
vi.mock('react', () => ({
  useState: (initial: unknown) => {
    const index = hooks.cursor++;
    const slot = (hooks.slots[index] ??= { value: initial }) as { value: unknown };
    return [slot.value, (value: unknown) => { slot.value = value; }];
  },
  useRef: (initial: unknown) => hooks.slots[hooks.cursor++] ??= { current: initial },
  useCallback: (callback: unknown, deps: unknown[]) => {
    const index = hooks.cursor++;
    const previous = hooks.slots[index] as { callback: unknown; deps: unknown[] } | undefined;
    if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) hooks.slots[index] = { callback, deps };
    return (hooks.slots[index] as { callback: unknown }).callback;
  },
}));
vi.mock('expo-router', () => ({ useFocusEffect: (effect: typeof hooks.focus) => { hooks.focus = effect; } }));

import { useFocusData } from '../src/hooks/useFocusData';

function render<T>(loader: () => Promise<T>) {
  hooks.cursor = 0;
  return useFocusData(loader);
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

beforeEach(() => { hooks.slots = []; hooks.cursor = 0; });

describe('focus loader request ownership for paged transactions', () => {
  it('hides old data immediately on page/month change and ignores its pending result', async () => {
    const old = deferred<string>();
    const current = deferred<string>();
    const oldLoader = vi.fn(() => old.promise);
    const loader = vi.fn(() => current.promise);
    const oldReload = render(oldLoader).reload;
    const blur = hooks.focus();
    expect(render(loader)).toMatchObject({ data: null, loading: true, error: null });
    blur(); hooks.focus();
    await oldReload(); // The old closure must not enqueue another query.
    expect(oldLoader).toHaveBeenCalledTimes(1);
    current.resolve('TEST current page'); await flush();
    expect(render(loader).data).toBe('TEST current page');
    old.resolve('TEST stale month'); await flush();
    expect(render(loader).data).toBe('TEST current page');
  });

  it('lets only the newest refresh settle, even if an older request later fails', async () => {
    const old = deferred<string>();
    const current = deferred<string>();
    const loader = vi.fn().mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    render(loader); hooks.focus();
    const refreshing = render(loader).reload();
    expect(render(loader)).toMatchObject({ data: null, loading: true, error: null });
    current.resolve('TEST refreshed'); await refreshing;
    old.reject(new Error('TEST stale failure')); await flush();
    expect(render(loader)).toMatchObject({ data: 'TEST refreshed', loading: false, error: null });
  });

  it('does not publish a result after blur and reloads on refocus', async () => {
    const pending = deferred<string>();
    const loader = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue('TEST focus reload');
    render(loader); const blur = hooks.focus();
    blur();
    pending.resolve('TEST blurred result'); await flush();
    expect(render(loader).data).toBeNull();
    await render(loader).reload();
    expect(loader).toHaveBeenCalledTimes(1);
    hooks.focus(); await flush();
    expect(render(loader)).toMatchObject({ data: 'TEST focus reload', loading: false, error: null });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('clears failed data, exposes retry, then clears the error on a successful empty result', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('TEST read failure')).mockResolvedValue([]);
    render(loader); hooks.focus(); await flush();
    expect(render(loader)).toMatchObject({ data: null, loading: false });
    expect(render(loader).error).toBeTruthy();
    const retry = render(loader).reload();
    expect(render(loader)).toMatchObject({ data: null, loading: true, error: null });
    await retry;
    expect(render(loader)).toMatchObject({ data: [], loading: false, error: null });
  });
});
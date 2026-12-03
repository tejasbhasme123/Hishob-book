import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { friendlyError } from './errors';

// Callers memoize their loader, including the selected month in its dependencies.
// Blur, month changes and newer refreshes invalidate all earlier results.
export function useFocusData<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<{ owner: typeof loader; data: T | null; loading: boolean; error: string | null }>({ owner: loader, data: null, loading: true, error: null });
  const latestLoader = useRef(loader);
  latestLoader.current = loader;
  const generation = useRef(0);
  const focused = useRef(false);
  const reload = useCallback(async () => {
    // A mutation may finish after a month change and call its old reload closure.
    if (!focused.current || latestLoader.current !== loader) return;
    const current = ++generation.current;
    const isCurrent = () => focused.current && current === generation.current && latestLoader.current === loader;
    setState({ owner: loader, data: null, loading: true, error: null });
    try {
      const next = await loader();
      if (isCurrent()) setState({ owner: loader, data: next, loading: false, error: null });
    } catch (cause) {
      if (isCurrent()) {
        setState({ owner: loader, data: null, loading: false, error: friendlyError(cause, 'Could not load your local data. Please retry.') });
      }
    }
  }, [loader]);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    void reload();
    return () => { focused.current = false; generation.current += 1; };
  }, [reload]));
  const current = state.owner === loader;
  return { data: current ? state.data : null, loading: current ? state.loading : true, error: current ? state.error : null, reload };
}
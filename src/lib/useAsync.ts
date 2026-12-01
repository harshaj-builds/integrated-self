import { useCallback, useEffect, useRef, useState } from 'react';

export type AsyncState<T> = { data: T | null; error: unknown; loading: boolean; reload: () => void };

/** Runs `fn` on mount and when deps change; exposes loading, error and reload. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<{ data: T | null; error: unknown; loading: boolean }>({ data: null, error: null, loading: true });
  const [nonce, setNonce] = useState(0);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn().then(
      (data) => live.current && setState({ data, error: null, loading: false }),
      (error) => live.current && setState({ data: null, error, loading: false }),
    );
    return () => {
      live.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}

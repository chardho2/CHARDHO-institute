import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Fetch a GET endpoint with loading/error state and a reload function. */
export function useApi(path, { enabled = true, refreshKey = 0 } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, meta: null, loading: false, error: null });
      return undefined;
    }
    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    api
      .get(path)
      .then((payload) => {
        if (!cancelled) setState({ data: payload.data, meta: payload.meta || null, loading: false, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ data: null, meta: null, loading: false, error });
      });
    return () => {
      cancelled = true;
    };
  }, [path, enabled, nonce, refreshKey]);

  return { ...state, reload };
}

/** Delay a fast-changing value (used for search inputs). */
export function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Lock body scroll while a modal is open. */
export function useScrollLock(locked) {
  useEffect(() => {
    if (!locked) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);
}

import { useEffect, useState } from 'react';
import { ApiError, getJson } from '../api/client';

interface RequestState<T> {
  key: string;
  loading: boolean;
  data: T | null;
  error: ApiError | null;
}

export function useApi<T>(url: string, delay = 0) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RequestState<T>>({ key: url, loading: true, data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    setState({ key: url, loading: true, data: null, error: null });
    const timer = setTimeout(async () => {
      try {
        const data = await getJson<T>(url, controller.signal);
        if (!controller.signal.aborted) setState({ key: url, loading: false, data, error: null });
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ key: url, loading: false, data: null, error: error instanceof ApiError ? error : new ApiError(0) });
        }
      }
    }, delay);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [url, attempt, delay]);

  return {
    loading: state.key !== url || state.loading,
    data: state.key === url ? state.data : null,
    error: state.key === url ? state.error : null,
    retry: () => setAttempt((value) => value + 1),
  };
}

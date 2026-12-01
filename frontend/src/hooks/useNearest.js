// useNearest.js - asks the backend for the nearest facility + route + travel time.
// USED BY App.jsx. `run` is called whenever the origin, target type, mode or area changes.
// The request counter drops stale answers (user clicks twice quickly -> only the last counts).
import { useCallback, useRef, useState } from "react";
import { getNearest } from "../api/client";

export function useNearest() {
  const [state, setState] = useState({ result: null, loading: false, error: null });
  const latest = useRef(0);

  const run = useCallback(async (params) => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await getNearest(params);
      if (id === latest.current) setState({ result, loading: false, error: null });
    } catch (e) {
      if (id === latest.current) setState({ result: null, loading: false, error: e.message });
    }
  }, []);

  const clear = useCallback(() => {
    latest.current++;
    setState({ result: null, loading: false, error: null });
  }, []);

  return { ...state, run, clear };
}

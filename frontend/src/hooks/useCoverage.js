// useCoverage.js - fetches the coverage-gap polygons (GET /coverage) while the "Coverage gaps" box is ticked.
// USED BY App.jsx, which gives `data` to CoverageLayer (the red shading) and the whole result to
// LayerControl (the status line under the controls). `cancelled` drops a slow answer that arrives
// after the user already changed the facility type, distance or area.
import { useEffect, useState } from "react";
import { getCoverage } from "../api/client";

export function useCoverage(enabled, areaKey, type, threshold) {
  const [state, setState] = useState({ data: null, loading: false, error: null });

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    let cancelled = false;
    setState({ data: null, loading: true, error: null });
    // Wait 150 ms before asking, so dragging the distance slider doesn't send a request for every step.
    const timer = setTimeout(() => {
      getCoverage(areaKey, type, threshold)
        .then((data) => !cancelled && setState({ data, loading: false, error: null }))
        .catch((e) => !cancelled && setState({ data: null, loading: false, error: e.message }));
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, areaKey, type, threshold]);

  return state;
}
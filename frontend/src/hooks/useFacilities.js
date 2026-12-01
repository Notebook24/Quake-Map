// useFacilities.js - fetches one facility layer (GeoJSON) when it is switched on.
// USED BY FacilityLayer.jsx. The `cancelled` flag ignores a slow response that arrives
// after the user already switched area or turned the layer off.
import { useEffect, useState } from "react";
import { getFacilities } from "../api/client";

export function useFacilities(areaKey, type) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    getFacilities(areaKey, type)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [areaKey, type]);

  return { data, error };
}

// CoverageLayer.jsx - shades areas with NO facility within the chosen distance.
// Data is precomputed (scripts/precompute.py) and read from GET /coverage.
// USED BY App.jsx when "Coverage gaps" is on.
import { useEffect, useState } from "react";
import { GeoJSON } from "react-leaflet";
import { getCoverage } from "../api/client";

export default function CoverageLayer({ areaKey, type, threshold }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    getCoverage(areaKey, type, threshold).then((d) => !cancelled && setData(d)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [areaKey, type, threshold]);

  if (!data || data.features.length === 0) return null;

  return (
    <GeoJSON
      key={`${areaKey}-${type}-${threshold}`}
      data={data}
      style={{ color: "#9d0208", weight: 1, fillColor: "#d00000", fillOpacity: 0.22, dashArray: "4 4" }}
    />
  );
}

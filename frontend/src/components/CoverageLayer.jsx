// CoverageLayer.jsx - shades areas with NO facility within the chosen distance.
// Data is precomputed (scripts/precompute.py), read from GET /coverage by hooks/useCoverage.js.
// USED BY App.jsx when "Coverage gaps" is on. The status text lives in LayerControl.jsx.
import { GeoJSON } from "react-leaflet";

export default function CoverageLayer({ areaKey, type, threshold, data }) {
  if (!data || data.features.length === 0) return null;

  return (
    <GeoJSON
      key={`${areaKey}-${type}-${threshold}`}
      data={data}
      style={{ color: "#9d0208", weight: 1, fillColor: "#d00000", fillOpacity: 0.22, dashArray: "4 4" }}
    />
  );
}
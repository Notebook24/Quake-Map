// HazardLayer.jsx - fault lines / liquefaction / ground-shaking from GET /hazards.
// USED BY App.jsx when a hazard checkbox is on. Polygons are shaded by severity.
import { useEffect, useState } from "react";
import { GeoJSON } from "react-leaflet";
import { getHazards } from "../api/client";

const FILL = { high: 0.45, moderate: 0.3, low: 0.15 };

export default function HazardLayer({ areaKey, layer }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    getHazards(areaKey, layer.id).then((d) => !cancelled && setData(d)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [areaKey, layer.id]);

  if (!data || data.features.length === 0) return null;

  return (
    <GeoJSON
      key={`${areaKey}-${layer.id}-${data.features.length}`}
      data={data}
      style={(f) => ({
        color: layer.color,
        weight: f.geometry.type.includes("Line") ? 3 : 1,
        fillColor: layer.color,
        fillOpacity: FILL[f.properties.severity] ?? 0.25,
      })}
      onEachFeature={(f, l) =>
        l.bindPopup(`${layer.label}${f.properties.severity ? ` (${f.properties.severity})` : ""}` +
          `${f.properties.source ? `<br/>Source: ${f.properties.source}` : ""}`)
      }
    />
  );
}

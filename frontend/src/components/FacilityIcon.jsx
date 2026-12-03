// FacilityIcon.jsx - the little icon for each facility type (hospital cross, school cap, ...).
// One source of truth, used in three places:
//   markerIcon(layer)  : the round colored map marker (Leaflet divIcon)    -> FacilityLayer.jsx
//   <FacilityBadge/>   : the same badge as a React element                  -> Legend, LayerControl, PlaceCard
// Colors come from config/layers.js; the glyphs below are keyed by the same layer `id`.
// To give a NEW facility type an icon, add a line to GLYPHS (24x24 drawing, white on the badge).
// Types without a glyph fall back to a plain dot.
import { useEffect } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";

const STROKE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

export const GLYPHS = {
  hospital: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  clinic: '<path fill-rule="evenodd" d="M9 3h6v3h4a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h4V3zm2 2v1h2V5h-2zm0 5v2H9v2h2v2h2v-2h2v-2h-2v-2h-2z"/>',
  pharmacy: '<path d="M21 5h-2.64l1.14-3.14L17.15 1l-1.46 4H3v2l2 6-2 6v2h18v-2l-2-6 2-6V5zm-5 9h-3v3h-2v-3H8v-2h3V9h2v3h3v2z"/>',
  fire_station: '<path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z"/>',
  police: '<path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/>',
  evacuation: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
  school: '<path d="M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/>',
  park: '<path d="M12 2L6 11h3l-4 6h5v5h4v-5h5l-4-6h3z"/>',
  fuel: '<path fill-rule="evenodd" d="M4 3h9a1 1 0 011 1v8h1a2 2 0 012 2v3a1 1 0 002 0V9l-2-2 1.4-1.4 3.6 3.6v8a3 3 0 01-6 0v-3h-1v6H4V3zm2 2v5h6V5H6z"/>',
  substation: '<path d="M13 2L5 13h5l-1 9 9-12h-5z"/>',
  water_tower: '<path d="M12 2C6.7 6.5 4 10.5 4 13.8 4 18.8 7.8 22 12 22s8-3.2 8-8.2C20 10.5 17.3 6.5 12 2z"/>',
  cell_tower: `<g ${STROKE}><path d="M12 11v10M8 21h8"/><path d="M8.2 8.2a5.5 5.5 0 000 7.6M15.8 8.2a5.5 5.5 0 010 7.6M5.4 5.4a9.5 9.5 0 000 13.2M18.6 5.4a9.5 9.5 0 010 13.2"/></g><circle cx="12" cy="12" r="1.6"/>`,
  supermarket: '<path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/>',
  warehouse: '<path d="M12 2l9 4v14h-3V10H6v10H3V6z"/><path d="M8 12h8v2H8zM8 15h8v2H8zM8 18h8v2H8z"/>',
  helipad: '<path d="M7 4h3v6h4V4h3v16h-3v-7h-4v7H7z"/>',
  dam: `<g ${STROKE}><path d="M2.5 8c2.2-2.4 3.8 2.4 6 0s3.8 2.4 6 0 3.8 2.4 6 0"/><path d="M2.5 13c2.2-2.4 3.8 2.4 6 0s3.8 2.4 6 0 3.8 2.4 6 0"/><path d="M2.5 18c2.2-2.4 3.8 2.4 6 0s3.8 2.4 6 0 3.8 2.4 6 0"/></g>`,
  landmark: '<path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>',
};

const svg = (id, px) =>
  GLYPHS[id]
    ? `<svg viewBox="0 0 24 24" width="${px}" height="${px}" fill="currentColor" aria-hidden="true" focusable="false">${GLYPHS[id]}</svg>`
    : "";

// ---- map marker (Leaflet) ----
const cache = new Map();
export function markerIcon(layer) {
  if (!cache.has(layer.id)) {
    cache.set(
      layer.id,
      L.divIcon({
        className: "fac-pin", // replaces Leaflet's default white square
        html: `<span class="fac-badge" style="background:${layer.color}">${svg(layer.id, 15)}</span>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        tooltipAnchor: [0, -10],
      })
    );
  }
  return cache.get(layer.id);
}

// ---- same badge as a React element (legend, checkboxes, cards) ----
export function FacilityBadge({ layer, size = "sm" }) {
  const px = size === "sm" ? 12 : 16;
  return (
    <span
      className={`fac-badge ${size}`}
      style={{ background: layer.color }}
      // The markup is a fixed string from GLYPHS above, never user data.
      dangerouslySetInnerHTML={{ __html: GLYPHS[layer.id] ? svg(layer.id, px) : "" }}
    />
  );
}

// ---- zoom scaling ----
// Markers shrink as you zoom out so they don't pile on top of each other, and reach full size
// at zoom 16 and closer. Done with a CSS variable (--fac-scale) on the map, so no marker is redrawn.
// Rendered once inside the map by MapView.jsx.
const scaleFor = (zoom) => Math.max(0.82, Math.min(1, 0.82 + (zoom - 11) * 0.116));

export function IconZoomScale() {
  const map = useMap();
  useEffect(() => {
    const apply = () => map.getContainer().style.setProperty("--fac-scale", scaleFor(map.getZoom()).toFixed(3));
    apply();
    map.on("zoom zoomend", apply);
    return () => map.off("zoom zoomend", apply);
  }, [map]);
  return null;
}
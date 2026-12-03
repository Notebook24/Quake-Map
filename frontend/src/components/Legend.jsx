// Legend.jsx - a small key for whatever is switched on. USED BY App.jsx.
import { FACILITY_LAYERS, HAZARD_LAYERS, ROUTE_COLOR } from "../config/layers";
import { FacilityBadge } from "./FacilityIcon";

export default function Legend({ active, hasRoute }) {
  const facilities = FACILITY_LAYERS.filter((l) => active.has(l.id));
  const hazards = HAZARD_LAYERS.filter((h) => active.has(`hazard:${h.id}`));
  if (!facilities.length && !hazards.length && !hasRoute && !active.has("coverage")) return null;

  return (
    <div className="legend" aria-label="Map legend">
      {facilities.map((l) => (
        <div key={l.id}><FacilityBadge layer={l} /> {l.label}</div>
      ))}
      {hazards.map((h) => (
        <div key={h.id}><i className="swatch-line" style={{ background: h.color }} /> {h.label}</div>
      ))}
      {active.has("coverage") && <div><i className="swatch-gap" /> Coverage gap</div>}
      {hasRoute && <div><i className="swatch-line" style={{ background: ROUTE_COLOR }} /> Route</div>}
    </div>
  );
}
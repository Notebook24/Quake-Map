// LayerControl.jsx - checkboxes that switch map layers on and off.
// Three groups: facilities (grouped by category, each with its map icon), hazards, and coverage gaps.
// Holds NO data of its own; App.jsx owns the state and passes it down. USED BY App.jsx.
import {
  COVERAGE_THRESHOLDS, COVERAGE_TYPES, FACILITY_LAYERS, HAZARD_LAYERS, layerById,
} from "../config/layers";
import { FacilityBadge } from "./FacilityIcon";

export default function LayerControl({ active, onToggle, coverage, onCoverageChange }) {
  const groups = [...new Set(FACILITY_LAYERS.map((l) => l.group))];

  return (
    <div className="layers">
      {groups.map((g) => (
        <fieldset key={g}>
          <legend>{g}</legend>
          {FACILITY_LAYERS.filter((l) => l.group === g).map((l) => (
            <label key={l.id} className="check">
              <input type="checkbox" checked={active.has(l.id)} onChange={() => onToggle(l.id)} />
              <FacilityBadge layer={l} />
              {l.label}
            </label>
          ))}
        </fieldset>
      ))}

      <fieldset>
        <legend>Earthquake hazards</legend>
        {HAZARD_LAYERS.map((h) => (
          <label key={h.id} className="check">
            <input type="checkbox" checked={active.has(`hazard:${h.id}`)} onChange={() => onToggle(`hazard:${h.id}`)} />
            <i className="swatch-line" style={{ background: h.color }} />
            {h.label}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>Coverage gaps</legend>
        <label className="check">
          <input type="checkbox" checked={active.has("coverage")} onChange={() => onToggle("coverage")} />
          Show areas with no
        </label>
        <div className="row">
          <select value={coverage.type} onChange={(e) => onCoverageChange({ ...coverage, type: e.target.value })}>
            {COVERAGE_TYPES.map((t) => (
              <option key={t} value={t}>{layerById(t)?.label ?? t}</option>
            ))}
          </select>
          <select value={coverage.threshold}
            onChange={(e) => onCoverageChange({ ...coverage, threshold: Number(e.target.value) })}>
            {COVERAGE_THRESHOLDS.map((m) => (
              <option key={m} value={m}>within {m / 1000} km</option>
            ))}
          </select>
        </div>
      </fieldset>
    </div>
  );
}
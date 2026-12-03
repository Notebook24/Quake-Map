// LayerControl.jsx - checkboxes that switch map layers on and off.
// Two groups: facilities (grouped by category, each with its map icon) and earthquake hazards.
// (Coverage gaps have their own card: CoveragePanel.jsx.)
// Holds NO data of its own; App.jsx owns the state and passes it down. USED BY App.jsx.
import { FACILITY_LAYERS, HAZARD_LAYERS } from "../config/layers";
import { FacilityBadge } from "./FacilityIcon";

export default function LayerControl({ active, onToggle }) {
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
    </div>
  );
}
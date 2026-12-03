// RoutePanel.jsx - pick what you're looking for, then click the map.
// Shows the nearest facility, road distance and estimated minutes returned by GET /nearest.
// "Find nearest" uses the custom FacilitySelect (icons + group headings); Travel is a two-button
// toggle under it, so nothing sits side by side and overflows the sidebar.
// USED BY App.jsx. State (target, mode, result) lives in App.jsx / useNearest.
import { FACILITY_LAYERS, NEAREST_TARGETS } from "../config/layers";
import FacilitySelect from "./FacilitySelect";

const OPTIONS = FACILITY_LAYERS.filter((l) => NEAREST_TARGETS.includes(l.id));

export default function RoutePanel({ target, onTarget, mode, onMode, origin, result, loading, error, onClear }) {
  return (
    <section className="panel route">
      <h2>Nearest by road</h2>

      <div className="field">
        <span>Find nearest</span>
        <FacilitySelect value={target} onChange={onTarget} options={OPTIONS} label="Find nearest" />
      </div>

      <div className="field" style={{ marginTop: 10 }}>
        <span>Travel</span>
        <div className="dr-modes seg" role="group" aria-label="Travel mode">
          {[["drive", "Driving"], ["walk", "Walking"]].map(([id, text]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => onMode(id)}>{text}</button>
          ))}
        </div>
      </div>

      {!origin && <p className="hint">Click anywhere on the map to set your location.</p>}
      {loading && <p className="hint">Finding the fastest route...</p>}
      {error && <p className="error">{error}</p>}

      {result && !loading && (
        <div className="result">
          <p className="name">{result.facility.name ?? "Unnamed facility"}</p>
          <p className="big">{result.minutes} min</p>
          <p className="meta">
            {(result.distance_m / 1000).toFixed(2)} km by road ({(result.straight_line_m / 1000).toFixed(2)} km
            straight line)
          </p>
          <p className="note">{result.note}</p>
        </div>
      )}

      {origin && <button className="link" onClick={onClear}>Clear route</button>}
    </section>
  );
}
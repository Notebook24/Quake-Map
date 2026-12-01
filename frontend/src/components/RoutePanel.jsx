// RoutePanel.jsx - pick what you're looking for, then click the map.
// Shows the nearest facility, road distance and estimated minutes returned by GET /nearest.
// USED BY App.jsx. State (target, mode, result) lives in App.jsx / useNearest.
import { FACILITY_LAYERS, NEAREST_TARGETS } from "../config/layers";

export default function RoutePanel({ target, onTarget, mode, onMode, origin, result, loading, error, onClear }) {
  return (
    <section className="panel route">
      <h2>Nearest by road</h2>
      <div className="row">
        <label className="field grow">
          <span>Find nearest</span>
          <select value={target} onChange={(e) => onTarget(e.target.value)}>
            {FACILITY_LAYERS.filter((l) => NEAREST_TARGETS.includes(l.id)).map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Travel</span>
          <select value={mode} onChange={(e) => onMode(e.target.value)}>
            <option value="drive">Driving</option>
            <option value="walk">Walking</option>
          </select>
        </label>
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

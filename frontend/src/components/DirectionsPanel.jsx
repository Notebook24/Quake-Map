// DirectionsPanel.jsx - "Directions between two places".
// Opened by the Directions button on a place card (that place becomes the destination).
// The user types or searches the start; the destination can be changed too.
//
// FLOW:  type a place + Enter -> GET /geocode (Nominatim, via the backend) -> pick a result
//        -> "Get directions" -> GET /route (road graph) -> route drawn on the map by MapView.
// Search runs on Enter / button only (not on every keystroke) to respect Nominatim's usage policy.
// USED BY App.jsx.
import { useEffect, useState } from "react";
import { geocode, getRoute } from "../api/client";

function PlaceInput({ label, value, onChange, areaKey, extras }) {
  const [text, setText] = useState(value?.label ?? "");
  const [hits, setHits] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // When the parent sets the value (card button, swap, my location), show it in the box.
  useEffect(() => setText(value?.label ?? ""), [value]);

  async function search() {
    if (text.trim().length < 3) return setError("Type at least 3 letters.");
    setBusy(true);
    setError(null);
    try {
      const results = await geocode(text, areaKey);
      setHits(results);
      if (results.length === 0) setError("No matches. Try a landmark, street or barangay name.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dp-input">
      <label>{label}</label>
      <div className="row">
        <input
          value={text}
          placeholder="Search a place"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        <button onClick={search} disabled={busy}>{busy ? "..." : "Search"}</button>
      </div>
      {extras}
      {error && <p className="error">{error}</p>}
      {hits.length > 0 && (
        <ul className="dp-hits">
          {hits.map((h) => (
            <li key={`${h.lat},${h.lon}`}>
              <button onClick={() => { onChange(h); setHits([]); setError(null); }}>{h.label}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function DirectionsPanel({ areaKey, initialTo, mapPin, onResult, onClose }) {
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(initialTo);
  const [mode, setMode] = useState("drive");
  const [state, setState] = useState({ loading: false, error: null, result: null });

  // A different card's Directions button was pressed while the panel is open.
  useEffect(() => setTo(initialTo), [initialTo]);
  // Any change to the places invalidates the old route.
  useEffect(() => {
    setState((s) => ({ ...s, result: null, error: null }));
    onResult(null);
  }, [from, to, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  function myLocation() {
    if (!navigator.geolocation) return setState((s) => ({ ...s, error: "Location isn't available in this browser." }));
    navigator.geolocation.getCurrentPosition(
      (p) => setFrom({ label: "My location", lat: p.coords.latitude, lon: p.coords.longitude }),
      () => setState((s) => ({ ...s, error: "Couldn't get your location. Allow location access, or search for a place." }))
    );
  }

  async function go() {
    setState({ loading: true, error: null, result: null });
    try {
      const result = await getRoute({
        from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon, mode, area: areaKey,
      });
      setState({ loading: false, error: null, result });
      onResult({ result, from, to });
    } catch (e) {
      setState({ loading: false, error: e.message, result: null });
    }
  }

  const { loading, error, result } = state;
  return (
    <section className="directions panel" aria-label="Directions">
      <div className="dp-head">
        <h2>Directions</h2>
        <button className="link" onClick={onClose}>Close</button>
      </div>

      <PlaceInput
        label="From" value={from} onChange={setFrom} areaKey={areaKey}
        extras={
          <div className="dp-quick">
            <button className="link" onClick={myLocation}>Use my location</button>
            {mapPin && (
              <button className="link" onClick={() => setFrom({ label: "Pin on map", ...mapPin })}>
                Use my map pin
              </button>
            )}
          </div>
        }
      />
      <button className="link dp-swap" onClick={() => { setFrom(to); setTo(from); }} disabled={!from && !to}>
        Swap
      </button>
      <PlaceInput label="To" value={to} onChange={setTo} areaKey={areaKey} />

      <div className="row dp-go">
        <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Travel mode">
          <option value="drive">Driving</option>
          <option value="walk">Walking</option>
        </select>
        <button className="dp-primary" disabled={!from || !to || loading} onClick={go}>
          {loading ? "Finding route..." : "Get directions"}
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {result && (
        <div className="result">
          <p className="big">{result.minutes} min</p>
          <p className="meta">{(result.distance_m / 1000).toFixed(2)} km by {mode === "drive" ? "road" : "foot"}</p>
          <p className="note">{result.note}</p>
        </div>
      )}
    </section>
  );
}

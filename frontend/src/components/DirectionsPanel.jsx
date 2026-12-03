// DirectionsPanel.jsx - "Directions between two places", laid out like Google Maps:
//   [o]  From input (with magnifier)   [locate] [swap]
//   [:]
//   [pin] To input   (with magnifier)
//   search results listed underneath: pin icon, bold name, grey address
//
// FLOW:  type a place + Enter (or the magnifier) -> GET /geocode (Nominatim, via the backend)
//        -> pick a result -> once BOTH From and To are set, GET /route runs by itself
//        -> route drawn on the map by MapView. Changing a place or the travel mode re-routes.
// If a search finds exactly one match it is picked automatically.
// Search runs on Enter / button only (not on every keystroke) to respect Nominatim's usage policy.
// Styles: styles/place-panel.css (classes starting with "dr-"). USED BY App.jsx.
import { useEffect, useState } from "react";
import { geocode, getRoute } from "../api/client";

// Material-style icon paths (24x24).
const ICONS = {
  search: "M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  locate: "M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0013 3.06V1h-2v2.06A8.994 8.994 0 003.06 11H1v2h2.06A8.994 8.994 0 0011 20.94V23h2v-2.06A8.994 8.994 0 0020.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z",
  swap: "M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z",
  pin: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z",
};

function Icon({ name, size = 20 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={ICONS[name]} fill="currentColor" />
    </svg>
  );
}

function PlaceInput({ field, label, value, onChange, areaKey, onSuggest, onError }) {
  const [text, setText] = useState(value?.label ?? "");
  const [busy, setBusy] = useState(false);

  // When the parent sets the value (place panel button, swap, my location), show it in the box.
  useEffect(() => setText(value?.label ?? ""), [value]);

  async function search() {
    if (text.trim().length < 3) return onError("Type at least 3 letters.");
    setBusy(true);
    onError(null);
    try {
      const results = await geocode(text, areaKey);
      if (results.length === 0) {
        onSuggest(null);
        onError("No matches. Try a landmark, street or barangay name.");
      } else if (results.length === 1) {
        onChange(results[0]);          // only one match: no need to make the user click it
      } else {
        onSuggest({ field, hits: results });
      }
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dr-field">
      <input
        value={text}
        placeholder={label}
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && search()}
      />
      <button className="dr-go" onClick={search} disabled={busy} aria-label={`Search ${label}`}>
        <Icon name="search" />
      </button>
    </div>
  );
}

export default function DirectionsPanel({ areaKey, initialTo, mapPin, onResult, onClose }) {
  const [from, setFrom] = useState(null);
  const [to, setTo] = useState(initialTo);
  const [mode, setMode] = useState("drive");
  const [route, setRoute] = useState({ loading: false, error: null, result: null });
  const [suggest, setSuggest] = useState(null);   // {field: "from"|"to", hits: [...]} while choosing
  const [notice, setNotice] = useState(null);     // search / location problems

  // A different place's Directions button was pressed while the panel is open.
  useEffect(() => setTo(initialTo), [initialTo]);

  function pick(field, place) {
    (field === "from" ? setFrom : setTo)(place);
    setSuggest(null);
    setNotice(null);
  }

  // Automatic routing: whenever both places (or the travel mode) are set, ask the API.
  // `cancelled` drops an old answer if the user changes something before it arrives.
  useEffect(() => {
    onResult(null);
    if (!from || !to) {
      setRoute({ loading: false, error: null, result: null });
      return;
    }
    let cancelled = false;
    setRoute({ loading: true, error: null, result: null });
    getRoute({ from_lat: from.lat, from_lon: from.lon, to_lat: to.lat, to_lon: to.lon, mode, area: areaKey })
      .then((result) => {
        if (cancelled) return;
        setRoute({ loading: false, error: null, result });
        onResult({ result, from, to });
      })
      .catch((e) => !cancelled && setRoute({ loading: false, error: e.message, result: null }));
    return () => {
      cancelled = true;
    };
  }, [from, to, mode, areaKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function myLocation() {
    if (!navigator.geolocation) return setNotice("Location isn't available in this browser.");
    navigator.geolocation.getCurrentPosition(
      (p) => pick("from", { label: "My location", lat: p.coords.latitude, lon: p.coords.longitude }),
      () => setNotice("Couldn't get your location. Allow location access, or search for a place.")
    );
  }

  const { loading, error, result } = route;
  const problem = notice || error;
  return (
    <section className="directions panel" aria-label="Directions">
      <div className="dp-head">
        <h2>Directions</h2>
        <button className="link" onClick={onClose}>Close</button>
      </div>

      <div className="dr-route">
        <div className="dr-rail" aria-hidden="true">
          <span className="o" />
          <span className="dots" />
          <span className="pin"><Icon name="pin" size={24} /></span>
        </div>

        <div className="dr-fields">
          <PlaceInput field="from" label="Choose starting point" value={from} areaKey={areaKey}
            onChange={(p) => pick("from", p)} onSuggest={setSuggest} onError={setNotice} />
          <PlaceInput field="to" label="Choose destination" value={to} areaKey={areaKey}
            onChange={(p) => pick("to", p)} onSuggest={setSuggest} onError={setNotice} />
        </div>

        <div className="dr-tools">
          <button className="dr-icon" data-tip="Use my location" aria-label="Use my location" onClick={myLocation}>
            <Icon name="locate" />
          </button>
          <button className="dr-icon end" data-tip="Swap" aria-label="Swap start and destination"
            onClick={() => { setFrom(to); setTo(from); setSuggest(null); }} disabled={!from && !to}>
            <Icon name="swap" />
          </button>
        </div>
      </div>

      {suggest && (
        <ul className="dr-sugg" aria-label="Search results">
          {suggest.hits.map((h) => {
            const [name, ...rest] = h.label.split(", ");
            return (
              <li key={`${h.lat},${h.lon}`}>
                <button onClick={() => pick(suggest.field, h)} title={h.label}>
                  <span className="ic"><Icon name="pin" /></span>
                  <span className="tx">
                    <strong>{name}</strong>
                    <span className="sub">{rest.join(", ")}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!suggest && mapPin && !from && (
        <ul className="dr-sugg">
          <li>
            <button onClick={() => pick("from", { label: "Pin on map", ...mapPin })}>
              <span className="ic"><Icon name="pin" /></span>
              <span className="tx"><strong>Use my map pin as the start</strong></span>
            </button>
          </li>
        </ul>
      )}

      <div className="dr-modes" role="group" aria-label="Travel mode">
        {[["drive", "Driving"], ["walk", "Walking"]].map(([id, text]) => (
          <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>{text}</button>
        ))}
      </div>

      {(!from || !to) && !problem && !suggest && (
        <p className="hint">Choose a start and a destination. The route appears automatically.</p>
      )}
      {loading && <p className="hint">Finding route...</p>}
      {problem && <p className="error">{problem}</p>}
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
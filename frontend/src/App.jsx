// App.jsx - the top-level component. It OWNS the state and wires everything together:
//
//   areas / area ........ which city is shown        (AreaSelector, MapView)
//   active .............. which layers are switched on (LayerControl -> layer components)
//   origin, target, mode  what the user is asking     (map click, RoutePanel -> useNearest)
//   selected ............ the place whose detail panel is open (dot click -> PlaceCard)
//
// DATA FLOW:  user click -> App state -> useNearest -> api/client.js -> FastAPI /nearest
//             -> result -> route line on MapView + numbers in RoutePanel
import { useCallback, useEffect, useState } from "react";
import { API_URL, getAreas } from "./api/client";
import AreaSelector from "./components/AreaSelector";
import CoveragePanel from "./components/CoveragePanel";
import CoverageLayer from "./components/CoverageLayer";
import DirectionsPanel from "./components/DirectionsPanel";
import FacilityLayer from "./components/FacilityLayer";
import HazardLayer from "./components/HazardLayer";
import LayerControl from "./components/LayerControl";
import Legend from "./components/Legend";
import MapView from "./components/MapView";
import PlaceCard from "./components/PlaceCard";
import RoutePanel from "./components/RoutePanel";
import { DEFAULT_ACTIVE, FACILITY_LAYERS, HAZARD_LAYERS } from "./config/layers";
import { useCoverage } from "./hooks/useCoverage";
import { useNearest } from "./hooks/useNearest";

export default function App() {
  const [areas, setAreas] = useState([]);
  const [areaKey, setAreaKey] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true); // the < / > tab on the map edge toggles it

  const [active, setActive] = useState(new Set(DEFAULT_ACTIVE));
  const [coverage, setCoverage] = useState({ type: "hospital", threshold: 2000 });

  const [origin, setOrigin] = useState(null);
  const [target, setTarget] = useState("hospital");
  const [mode, setMode] = useState("drive");
  const nearest = useNearest();
  const cov = useCoverage(active.has("coverage") && !!areaKey, areaKey, coverage.type, coverage.threshold);

  // Detail panel: {place, layer} for the dot the user clicked, or null.
  const [selected, setSelected] = useState(null);
  const selectPlace = useCallback((place, layer) => setSelected({ place, layer }), []);

  // Directions panel: `directionsTo` is the place whose Directions button was pressed.
  const [directionsTo, setDirectionsTo] = useState(null);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const [directions, setDirections] = useState(null); // {result, from, to} once a route is found
  const openDirections = useCallback((place) => {
    setDirectionsTo({ label: place.name ?? "Selected place", lat: place.lat, lon: place.lon });
    setDirectionsOpen(true);
    setSelected(null); // like Google Maps: the Directions panel replaces the place panel
  }, []);

  // Load the area list once.
  useEffect(() => {
    getAreas()
      .then((a) => {
        setAreas(a);
        setAreaKey(a[0]?.key ?? null);
      })
      .catch((e) => setLoadError(e.message));
  }, []);

  // Re-ask the API whenever the question changes.
  useEffect(() => {
    if (origin && areaKey) nearest.run({ lat: origin.lat, lon: origin.lon, type: target, mode, area: areaKey });
    else nearest.clear();
  }, [origin, target, mode, areaKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback((id) => {
    setActive((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const changeArea = (key) => {
    setOrigin(null);
    setSelected(null);
    setDirectionsOpen(false);
    setDirections(null);
    setAreaKey(key);
  };

  const area = areas.find((a) => a.key === areaKey);

  if (loadError) {
    return (
      <div className="splash">
        <h1>Can't reach the API</h1>
        <p>Tried {API_URL}. Is the backend running, and is VITE_API_URL correct?</p>
        <p className="error">{loadError}</p>
      </div>
    );
  }
  if (!area) return <div className="splash"><p>Loading map...</p></div>;

  return (
    <div className={`app${sidebarOpen ? "" : " collapsed"}`}>
      <aside className="sidebar">
        <header>
          <h1>Quake Map</h1>
          <p>Where help is, how to reach it, and what an earthquake could cut off.</p>
        </header>
        <AreaSelector areas={areas} value={areaKey} onChange={changeArea} />
        <RoutePanel
          target={target} onTarget={setTarget} mode={mode} onMode={setMode}
          origin={origin} result={nearest.result} loading={nearest.loading} error={nearest.error}
          onClear={() => setOrigin(null)}
        />
        <CoveragePanel
          on={active.has("coverage")} onToggle={() => toggle("coverage")}
          coverage={coverage} onChange={setCoverage} info={{ ...cov, city: area.city }}
        />
        <LayerControl active={active} onToggle={toggle} />
        <footer>
          Map data &copy; OpenStreetMap contributors. Hazard data from PHIVOLCS / GeoRisk PH where loaded.
          Not an official evacuation guide: follow LGU and PHIVOLCS advisories.
        </footer>
      </aside>

      <main className="stage">
        <button
          className="side-toggle"
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label={sidebarOpen ? "Hide side panel" : "Show side panel"}
          title={sidebarOpen ? "Hide side panel" : "Show side panel"}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path fill="currentColor"
              d={sidebarOpen ? "M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" : "M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6z"} />
          </svg>
        </button>
        <MapView
          area={area}
          origin={origin}
          route={nearest.result?.route}
          destination={nearest.result?.facility}
          directions={directions}
          onMapClick={(lat, lon) => setOrigin({ lat, lon })}
        >
          {/* Hazards first so they sit UNDER the facility dots. */}
          {HAZARD_LAYERS.filter((h) => active.has(`hazard:${h.id}`)).map((h) => (
            <HazardLayer key={h.id} areaKey={areaKey} layer={h} />
          ))}
          {active.has("coverage") && (
            <CoverageLayer areaKey={areaKey} type={coverage.type} threshold={coverage.threshold} data={cov.data} />
          )}
          {FACILITY_LAYERS.filter((l) => active.has(l.id)).map((l) => (
            <FacilityLayer key={l.id} areaKey={areaKey} area={area} layer={l} onSelect={selectPlace} />
          ))}
        </MapView>
        <Legend active={active} hasRoute={!!nearest.result} />
        {selected && (
          <PlaceCard
            key={`${selected.layer.id}-${selected.place.id}`}
            place={selected.place}
            layer={selected.layer}
            area={area}
            onDirections={openDirections}
            onClose={() => setSelected(null)}
          />
        )}
        {directionsOpen && (
          <DirectionsPanel
            areaKey={areaKey}
            initialTo={directionsTo}
            mapPin={origin}
            onResult={setDirections}
            onClose={() => { setDirectionsOpen(false); setDirections(null); }}
          />
        )}
      </main>
    </div>
  );
}
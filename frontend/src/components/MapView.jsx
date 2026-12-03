// MapView.jsx - the Leaflet map container.
// Draws: OSM basemap, the user's clicked origin, the route line, plus any layers passed as children.
// USED BY App.jsx.
//
// COORDINATE GOTCHA: GeoJSON (and the API) use [longitude, latitude].
// Leaflet markers/centers use [latitude, longitude]. react-leaflet's <GeoJSON> converts for you;
// when you build a marker by hand, swap them.
import { useEffect } from "react";
import L from "leaflet";
import {
  CircleMarker, GeoJSON, MapContainer, TileLayer, Tooltip, ZoomControl, useMap, useMapEvents,
} from "react-leaflet";
import { DIRECTIONS_COLOR, ROUTE_COLOR } from "../config/layers";
import { IconZoomScale } from "./FacilityIcon";

function Recenter({ center, zoom, areaKey }) {
  const map = useMap();
  // Only when the AREA changes, not on every render, or the map would fight the user's panning.
  useEffect(() => {
    map.setView(center, zoom);
  }, [areaKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Leaflet doesn't notice when its container changes size (e.g. the sidebar collapses),
// so watch the container and tell Leaflet to redraw into the new size.
function ResizeWatcher() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

// Zoom to a newly found Directions route so the whole trip is visible.
function FitRoute({ geometry }) {
  const map = useMap();
  useEffect(() => {
    if (geometry) map.fitBounds(L.geoJSON(geometry).getBounds(), { padding: [60, 60] });
  }, [geometry]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function Pin({ point, letter }) {
  return (
    <CircleMarker center={[point.lat, point.lon]} radius={11}
      pathOptions={{ color: "#fff", weight: 2, fillColor: DIRECTIONS_COLOR, fillOpacity: 1 }}>
      <Tooltip permanent direction="center" className="pin-label">{letter}</Tooltip>
    </CircleMarker>
  );
}

function ClickCatcher({ onClick }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function MapView({ area, origin, route, destination, directions, onMapClick, children }) {
  return (
    // Zoom buttons live bottom-right so the place panel (top-left) never covers them.
    <MapContainer center={area.center} zoom={area.zoom} className="map" zoomControl={false}>
      <ZoomControl position="bottomright" />
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <Recenter center={area.center} zoom={area.zoom} areaKey={area.key} />
      <ClickCatcher onClick={onMapClick} />
      <IconZoomScale />
      <ResizeWatcher />

      {children}

      {/* key forces a redraw: <GeoJSON> ignores prop changes after first render */}
      {route && (
        <GeoJSON
          key={JSON.stringify(route.coordinates[0]) + route.coordinates.length}
          data={route}
          style={{ color: ROUTE_COLOR, weight: 5, opacity: 0.9 }}
        />
      )}
      {destination && (
        <CircleMarker center={[destination.lat, destination.lon]} radius={11}
          pathOptions={{ color: ROUTE_COLOR, weight: 3, fillOpacity: 0 }} />
      )}
      {/* Directions panel route: A = start, B = destination */}
      {directions && (
        <>
          <GeoJSON key={`dir-${directions.result.minutes}-${directions.result.distance_m}`} data={directions.result.route}
            style={{ color: DIRECTIONS_COLOR, weight: 6, opacity: 0.9 }} />
          <FitRoute geometry={directions.result.route} />
          <Pin point={directions.from} letter="A" />
          <Pin point={directions.to} letter="B" />
        </>
      )}
      {origin && (
        <CircleMarker center={[origin.lat, origin.lon]} radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: ROUTE_COLOR, fillOpacity: 1 }} />
      )}
    </MapContainer>
  );
}
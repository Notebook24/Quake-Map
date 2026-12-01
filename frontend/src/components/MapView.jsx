// MapView.jsx - the Leaflet map container.
// Draws: OSM basemap, the user's clicked origin, the route line, plus any layers passed as children.
// USED BY App.jsx.
//
// COORDINATE GOTCHA: GeoJSON (and the API) use [longitude, latitude].
// Leaflet markers/centers use [latitude, longitude]. react-leaflet's <GeoJSON> converts for you;
// when you build a marker by hand, swap them.
import { useEffect } from "react";
import { CircleMarker, GeoJSON, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { ROUTE_COLOR } from "../config/layers";

function Recenter({ center, zoom, areaKey }) {
  const map = useMap();
  // Only when the AREA changes, not on every render, or the map would fight the user's panning.
  useEffect(() => {
    map.setView(center, zoom);
  }, [areaKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function ClickCatcher({ onClick }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function MapView({ area, origin, route, destination, onMapClick, children }) {
  return (
    <MapContainer center={area.center} zoom={area.zoom} className="map" zoomControl>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <Recenter center={area.center} zoom={area.zoom} areaKey={area.key} />
      <ClickCatcher onClick={onMapClick} />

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
      {origin && (
        <CircleMarker center={[origin.lat, origin.lon]} radius={7}
          pathOptions={{ color: "#fff", weight: 2, fillColor: ROUTE_COLOR, fillOpacity: 1 }} />
      )}
    </MapContainer>
  );
}

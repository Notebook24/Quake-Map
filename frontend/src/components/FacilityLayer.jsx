// FacilityLayer.jsx - one switched-on facility type drawn as colored dots with popups.
// USED BY App.jsx (one instance per active layer). Data from hooks/useFacilities.js.
import { CircleMarker, Popup } from "react-leaflet";
import { useFacilities } from "../hooks/useFacilities";

export default function FacilityLayer({ areaKey, layer }) {
  const { data } = useFacilities(areaKey, layer.id);
  if (!data) return null;

  return data.features.map((f) => {
    // GeoJSON gives [lon, lat]; Leaflet wants [lat, lon].
    const [lon, lat] = f.geometry.coordinates;
    return (
      <CircleMarker
        key={`${layer.id}-${f.properties.id}`}
        center={[lat, lon]}
        radius={6}
        pathOptions={{ color: "#fff", weight: 1.5, fillColor: layer.color, fillOpacity: 0.95 }}
      >
        <Popup>
          <strong>{f.properties.name ?? "Unnamed"}</strong>
          <br />
          {layer.label}
        </Popup>
      </CircleMarker>
    );
  });
}

// FacilityLayer.jsx - one switched-on facility type drawn as colored dots.
//   HOVER a dot -> small preview (PlacePreview, a Leaflet Tooltip)
//   CLICK a dot -> full card with the Directions button (PlaceCard, a Leaflet Popup)
// Phones have no hover, so tapping opens the full card directly.
// USED BY App.jsx (one instance per active layer). Data from hooks/useFacilities.js.
import { CircleMarker, Popup, Tooltip } from "react-leaflet";
import { useFacilities } from "../hooks/useFacilities";
import PlaceCard, { PlacePreview } from "./PlaceCard";

export default function FacilityLayer({ areaKey, area, layer, onDirections }) {
  const { data } = useFacilities(areaKey, layer.id);
  if (!data) return null;

  return data.features.map((f) => {
    // GeoJSON gives [lon, lat]; Leaflet wants [lat, lon].
    const [lon, lat] = f.geometry.coordinates;
    const place = { ...f.properties, lat, lon };
    return (
      <CircleMarker
        key={`${layer.id}-${f.properties.id}`}
        center={[lat, lon]}
        radius={6}
        pathOptions={{ color: "#fff", weight: 1.5, fillColor: layer.color, fillOpacity: 0.95 }}
        eventHandlers={{
          mouseover: (e) => e.target.setRadius(9),   // grow the dot so the user sees what they're on
          mouseout: (e) => e.target.setRadius(6),
          popupopen: (e) => e.target.closeTooltip(), // don't show the preview on top of the full card
        }}
      >
        <Tooltip direction="top" offset={[0, -8]} opacity={1} className="place-tip">
          <PlacePreview place={place} layer={layer} />
        </Tooltip>
        <Popup minWidth={260} maxWidth={300} className="place-popup">
          <PlaceCard place={place} layer={layer} area={area} onDirections={onDirections} />
        </Popup>
      </CircleMarker>
    );
  });
}

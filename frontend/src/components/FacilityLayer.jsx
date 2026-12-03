// FacilityLayer.jsx - one switched-on facility type drawn as round icon markers
// (hospital cross, school cap, ... see FacilityIcon.jsx).
//   HOVER a marker -> small preview: name, type, address, open/closed (PlacePreview, a Leaflet Tooltip)
//   CLICK a marker -> tells App.jsx to open the detail panel (PlaceCard) for that place
// Phones have no hover, so tapping goes straight to the panel.
// USED BY App.jsx (one instance per active layer). Data from hooks/useFacilities.js.
import { Marker, Tooltip } from "react-leaflet";
import { useFacilities } from "../hooks/useFacilities";
import { markerIcon } from "./FacilityIcon";
import { PlacePreview } from "./PlaceCard";

export default function FacilityLayer({ areaKey, area, layer, onSelect }) {
  const { data } = useFacilities(areaKey, layer.id);
  if (!data) return null;
  const icon = markerIcon(layer);

  return data.features.map((f) => {
    // GeoJSON gives [lon, lat]; Leaflet wants [lat, lon].
    const [lon, lat] = f.geometry.coordinates;
    const place = { ...f.properties, lat, lon };
    return (
      <Marker
        key={`${layer.id}-${f.properties.id}`}
        position={[lat, lon]}
        icon={icon}
        riseOnHover // the hovered icon jumps above its neighbours
        eventHandlers={{
          click: (e) => {
            e.target.closeTooltip();
            onSelect(place, layer);
          },
        }}
      >
        <Tooltip direction="top" opacity={1} className="place-tip">
          <PlacePreview place={place} layer={layer} area={area} />
        </Tooltip>
      </Marker>
    );
  });
}
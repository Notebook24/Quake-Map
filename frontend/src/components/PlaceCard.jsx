// PlaceCard.jsx - the info card for one place. Two versions:
//   PlacePreview : small, shown on HOVER (a Leaflet tooltip). Tooltips can't contain clickable
//                  buttons and don't exist on phones, so it only teases: photo, name, type.
//   PlaceCard    : full card, shown on CLICK/TAP (a Leaflet popup). Has the Directions button.
// USED BY components/FacilityLayer.jsx.
//
// WHAT IS SHOWN
//   with a photo   : photo (from OSM's wikimedia_commons / image tag, see utils/photo.js)
//   without a photo: a colored header with the facility type, so the card never looks broken
//   always         : name, type, City/Province, address, coordinates, Directions button
//   when known     : phone, opening hours, website, wheelchair access, capacity, hazard warnings
import { useState } from "react";
import { HAZARD_NAMES, formatCoords, osmUrl, phoneHref, placeAddress, safeHttpUrl } from "../utils/place";
import { placePhoto } from "../utils/photo";

function Photo({ photo, layer }) {
  const [failed, setFailed] = useState(false); // broken link or file removed -> use the no-photo layout
  if (photo && !failed) {
    return (
      <figure className="pc-photo">
        <img src={photo.src} alt="" loading="lazy" onError={() => setFailed(true)} />
        <figcaption>
          Photo: <a href={photo.page} target="_blank" rel="noreferrer">{photo.credit}</a>
        </figcaption>
      </figure>
    );
  }
  return (
    <div className="pc-nophoto" style={{ background: layer.color }}>
      <strong>{layer.one}</strong>
      <span>No photo yet</span>
    </div>
  );
}

export function PlacePreview({ place, layer }) {
  const photo = placePhoto(place.attributes);
  const [failed, setFailed] = useState(false);
  return (
    <div className="pv">
      {photo && !failed ? (
        <img src={photo.src.replace("width=480", "width=120")} alt="" onError={() => setFailed(true)} />
      ) : (
        <i style={{ background: layer.color }} />
      )}
      <div>
        <strong>{place.name ?? `Unnamed ${layer.one.toLowerCase()}`}</strong>
        <span>{layer.one} · click for details</span>
      </div>
    </div>
  );
}

export default function PlaceCard({ place, layer, area, onDirections }) {
  const a = place.attributes ?? {};
  const addr = placeAddress(a, area);
  const photo = placePhoto(a);
  const web = a.website || a["contact:website"];
  const webHref = web ? safeHttpUrl(web) : null;
  const phone = a.phone || a["contact:phone"];
  const edit = osmUrl(place.osm_id);
  const [copied, setCopied] = useState(false);
  const coords = formatCoords(place.lat, place.lon);

  const copy = () =>
    navigator.clipboard?.writeText(coords).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });

  return (
    <div className="pc">
      <Photo photo={photo} layer={layer} />
      <div className="pc-body">
        <h3>{place.name ?? `Unnamed ${layer.one.toLowerCase()}`}</h3>
        <p className="pc-kind">
          {layer.one}
          {a.wheelchair === "yes" && " · Wheelchair accessible"}
        </p>

        {place.risks?.length > 0 && (
          <p className="pc-risk">
            Warning: {[...new Set(place.risks.map((r) => `${HAZARD_NAMES[r.hazard_type] ?? r.hazard_type}${r.severity ? ` (${r.severity})` : ""}`))].join(", ")}
          </p>
        )}

        <dl>
          <dt>City / Province</dt>
          <dd>{[addr.city, addr.province].filter(Boolean).join(", ") || "Not available"}</dd>

          <dt>Address</dt>
          <dd>
            {addr.hasStreet
              ? [addr.street, addr.barangay && `Brgy. ${addr.barangay.replace(/^brgy\.?\s*/i, "")}`].filter(Boolean).join(", ")
              : "Not mapped in OpenStreetMap yet"}
          </dd>

          <dt>Coordinates</dt>
          <dd>
            {coords}{" "}
            <button className="pc-copy" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
          </dd>

          {a.capacity && <><dt>Capacity</dt><dd>{a.capacity} people</dd></>}
          {a.verified === true && <><dt>Source</dt><dd>{a.source ?? "Local list"} (verified)</dd></>}
          {phone && <><dt>Phone</dt><dd>{phoneHref(phone) ? <a href={phoneHref(phone)}>{phone}</a> : phone}</dd></>}
          {a.opening_hours && <><dt>Hours</dt><dd>{a.opening_hours}</dd></>}
          {webHref && <><dt>Website</dt><dd><a href={webHref} target="_blank" rel="noreferrer">{web}</a></dd></>}
        </dl>

        <div className="pc-actions">
          <button className="pc-directions" onClick={() => onDirections(place)}>Directions</button>
          {edit && (
            <a href={edit} target="_blank" rel="noreferrer">
              {photo && a["addr:street"] ? "View on OpenStreetMap" : "Add details on OpenStreetMap"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

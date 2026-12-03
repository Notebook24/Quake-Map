// PlaceCard.jsx - everything about ONE place. Two versions:
//   PlacePreview : small, shown on HOVER (a Leaflet tooltip): photo/dot, name, type,
//                  ADDRESS and open/closed. Tooltips can't hold buttons and don't exist on phones.
//   PlaceCard    : the Google-Maps-style DETAIL PANEL, shown on CLICK/TAP. It is NOT a Leaflet
//                  popup any more: App.jsx renders it beside the map (a bottom sheet on phones).
// USED BY components/FacilityLayer.jsx (preview) and App.jsx (panel).
//
// WHAT THE PANEL SHOWS
//   header : photo (OSM wikimedia_commons / image tag, see utils/photo.js) or a colored banner
//   always : name, type, open/closed, action buttons, address, coordinates
//   when known : hours (tap to expand the week), phone, website, capacity, source, hazard warnings
// Ratings and review counts are NOT shown: OSM has none, and Google's are not licensed for reuse.
import { useMemo, useState } from "react";
import "../styles/place-panel.css";
import { FacilityBadge } from "./FacilityIcon";
import {
  HAZARD_NAMES, addressLine, formatCoords, mapUrl, osmUrl, phoneHref, placeAddress, safeHttpUrl,
} from "../utils/place";
import { hoursInfo } from "../utils/hours";
import { placePhoto } from "../utils/photo";

// Material-style icon paths (24x24).
const ICONS = {
  pin: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z",
  clock: "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z",
  globe: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z",
  phone: "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
  people: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
  directions: "M21.71 11.29l-9-9a.996.996 0 00-1.41 0l-9 9a.996.996 0 000 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 000-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z",
  share: "M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z",
  copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
  edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 000-1.41l-2.34-2.34a.996.996 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  close: "M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
};

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d={ICONS[name]} fill="currentColor" />
    </svg>
  );
}

function Photo({ photo, layer }) {
  const [failed, setFailed] = useState(false); // broken link or file removed -> use the no-photo layout
  if (photo && !failed) {
    return (
      <figure className="pp-photo">
        <img src={photo.src} alt="" onError={() => setFailed(true)} />
        <figcaption>
          Photo: <a href={photo.page} target="_blank" rel="noreferrer">{photo.credit}</a>
        </figcaption>
      </figure>
    );
  }
  return (
    <div className="pp-nophoto" style={{ background: layer.color }}>
      <FacilityBadge layer={layer} size="lg" />
      <span>{layer.one}</span>
    </div>
  );
}

export function PlacePreview({ place, layer, area }) {
  const photo = placePhoto(place.attributes);
  const [failed, setFailed] = useState(false);
  const hours = useMemo(() => hoursInfo(place.attributes?.opening_hours), [place.attributes]);
  const addr = addressLine(place.attributes, area);
  return (
    <div className="pv">
      {photo && !failed ? (
        <img src={photo.src.replace("width=480", "width=120")} alt="" onError={() => setFailed(true)} />
      ) : (
        <FacilityBadge layer={layer} size="lg" />
      )}
      <div>
        <strong>{place.name ?? `Unnamed ${layer.one.toLowerCase()}`}</strong>
        <span>{layer.one}</span>
        <span className="pv-addr">{addr ?? "Address not mapped yet"}</span>
        {hours && (hours.status === "open" || hours.status === "closed") && (
          <span className={`pv-hours ${hours.status}`}>{hours.label}</span>
        )}
      </div>
    </div>
  );
}

function Row({ icon, children }) {
  return (
    <div className="pp-row">
      <span className="pp-icon"><Icon name={icon} /></span>
      <div className="pp-val">{children}</div>
    </div>
  );
}

function Hours({ hours }) {
  if (!hours) return <span className="pp-muted">Opening hours not mapped yet</span>;
  if (hours.status === "raw" || hours.status === "unknown") {
    return <span>{hours.label}</span>;
  }
  return (
    <details className="pp-hours">
      <summary className={hours.status}>{hours.label}</summary>
      <table>
        <tbody>
          {hours.rows.map((r) => (
            <tr key={r.day} className={r.today ? "today" : undefined}>
              <th scope="row">{r.day}</th>
              <td>{r.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {hours.note && <p className="pp-note">{hours.note}</p>}
    </details>
  );
}

export default function PlaceCard({ place, layer, area, onDirections, onClose }) {
  const a = place.attributes ?? {};
  const addr = placeAddress(a, area);
  const photo = placePhoto(a);
  const hours = useMemo(() => hoursInfo(a.opening_hours), [a.opening_hours]);
  const web = a.website || a["contact:website"];
  const webHref = web ? safeHttpUrl(web) : null;
  const phone = a.phone || a["contact:phone"];
  const edit = osmUrl(place.osm_id);
  const coords = formatCoords(place.lat, place.lon);
  const name = place.name ?? `Unnamed ${layer.one.toLowerCase()}`;
  const [msg, setMsg] = useState(null);

  const flash = (text) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 1600);
  };
  const copy = (text, done) =>
    navigator.clipboard?.writeText(text).then(() => flash(done)).catch(() => flash("Couldn't copy"));

  const share = () => {
    const url = edit ?? mapUrl(place.lat, place.lon);
    if (navigator.share) navigator.share({ title: name, url }).catch(() => {});
    else copy(url, "Link copied");
  };

  const risks = place.risks?.length
    ? [...new Set(place.risks.map((r) =>
        `${HAZARD_NAMES[r.hazard_type] ?? r.hazard_type}${r.severity ? ` (${r.severity})` : ""}`))]
    : [];

  return (
    <aside className="place-panel" aria-label={`Details for ${name}`}>
      <button className="pp-close" onClick={onClose} aria-label="Close details">
        <Icon name="close" />
      </button>
      <Photo photo={photo} layer={layer} />

      <div className="pp-body">
        <h2>{name}</h2>
        <p className="pp-kind">
          {layer.one}
          {a.wheelchair === "yes" && " · Wheelchair accessible"}
        </p>
        {hours && (hours.status === "open" || hours.status === "closed") && (
          <p className={`pp-status ${hours.status}`}>{hours.label}</p>
        )}
        {risks.length > 0 && <p className="pp-risk">Warning: {risks.join(", ")}</p>}

        <div className="pp-actions">
          <button className="pp-act primary" onClick={() => onDirections(place)}>
            <span className="pp-circle"><Icon name="directions" /></span>
            Directions
          </button>
          <button className="pp-act" onClick={share}>
            <span className="pp-circle"><Icon name="share" /></span>
            Share
          </button>
          <button className="pp-act" onClick={() => copy(coords, "Coordinates copied")}>
            <span className="pp-circle"><Icon name="copy" /></span>
            Copy coords
          </button>
          {edit && (
            <a className="pp-act" href={edit} target="_blank" rel="noreferrer">
              <span className="pp-circle"><Icon name="edit" /></span>
              Edit on OSM
            </a>
          )}
        </div>
        <p className="pp-toast" role="status">{msg}</p>

        <div className="pp-rows">
          <Row icon="pin">
            {addr.hasStreet
              ? [[addr.street, addr.barangay && `Brgy. ${addr.barangay.replace(/^brgy\.?\s*/i, "")}`]
                  .filter(Boolean).join(", "), addr.city, addr.province].filter(Boolean).join(", ")
              : <>
                  <span className="pp-muted">Street address not mapped in OpenStreetMap yet</span>
                  <br />{[addr.city, addr.province].filter(Boolean).join(", ")}
                </>}
          </Row>
          <Row icon="clock"><Hours hours={hours} /></Row>
          {webHref && (
            <Row icon="globe">
              <a href={webHref} target="_blank" rel="noreferrer">{web}</a>
            </Row>
          )}
          {phone && (
            <Row icon="phone">
              {phoneHref(phone) ? <a href={phoneHref(phone)}>{phone}</a> : phone}
            </Row>
          )}
          {a.capacity && <Row icon="people">Capacity: {a.capacity} people</Row>}
          <Row icon="pin"><span className="pp-coords">{coords}</span></Row>
        </div>

        {a.verified === true && <p className="pp-note">Source: {a.source ?? "Local list"} (verified)</p>}
      </div>
    </aside>
  );
}
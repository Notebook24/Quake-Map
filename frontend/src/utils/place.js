// place.js - turns raw OSM tags into text for the place panel and the hover preview.
// USED BY components/PlaceCard.jsx.
//
// SAFETY NOTE: OSM is edited by the public, so tag values are untrusted. React escapes text
// automatically, but a link like "javascript:alert(1)" in a `website` tag would still be
// dangerous in an href. safeHttpUrl() and phoneHref() only let safe links through.

export const HAZARD_NAMES = {
  fault: "Near an active fault",
  liquefaction: "Liquefaction zone",
  earthquake_landslide: "Earthquake-induced landslide zone",
};

export function placeAddress(attrs = {}, area) {
  const street = [attrs["addr:housenumber"], attrs["addr:street"]].filter(Boolean).join(" ");
  const barangay = attrs["addr:barangay"] || attrs["addr:suburb"] || attrs.barangay || "";
  return {
    street,
    barangay,
    // Fall back to the area from config/areas.yaml, so City / Province always has a value.
    city: attrs["addr:city"] || area?.city || "",
    province: attrs["addr:province"] || area?.province || "",
    hasStreet: Boolean(street || barangay),
  };
}

const brgy = (b) => `Brgy. ${b.replace(/^brgy\.?\s*/i, "")}`;

// One line like "12 Shoe Ave, Brgy. Sto. Nino, Marikina City" (used by the panel and the hover preview).
// Returns null when OSM has no street or barangay, so callers can show "Address not mapped yet".
export function addressLine(attrs = {}, area) {
  const a = placeAddress(attrs, area);
  if (!a.hasStreet) return null;
  return [a.street, a.barangay && brgy(a.barangay), a.city].filter(Boolean).join(", ");
}

export const formatCoords = (lat, lon) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

export const osmUrl = (osmId) => (osmId ? `https://www.openstreetmap.org/${osmId}` : null);

export const mapUrl = (lat, lon) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=19/${lat}/${lon}`;

export function safeHttpUrl(value) {
  try {
    const u = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

export function phoneHref(value) {
  const digits = String(value).replace(/[^\d+]/g, "");
  return digits.length >= 5 ? `tel:${digits}` : null;
}
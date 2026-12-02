// place.js - turns raw OSM tags into text for the place card.
// USED BY components/PlaceCard.jsx.
//
// SAFETY NOTE: OSM is edited by the public, so tag values are untrusted. React escapes text
// automatically, but a link like "javascript:alert(1)" in a `website` tag would still be
// dangerous in an href. safeHttpUrl() and phoneHref() only let safe links through.

export const HAZARD_NAMES = {
  fault: "Near an active fault",
  liquefaction: "Liquefaction zone",
  ground_shaking: "Ground shaking zone",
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

export const formatCoords = (lat, lon) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

export const osmUrl = (osmId) => (osmId ? `https://www.openstreetmap.org/${osmId}` : null);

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

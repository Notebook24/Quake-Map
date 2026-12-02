// photo.js - finds a photo for a place, WITHOUT any paid or private service.
//
// OpenStreetMap does not store photos itself, but mappers can add two tags that point to one:
//   wikimedia_commons = "File:Something.jpg"        -> a free photo on Wikimedia Commons
//   image             = "https://..."               -> a link (Commons page or a direct .jpg/.png)
// Most places (especially clinics and barangay halls) have neither. Then this returns null and
// PlaceCard shows the no-photo layout. Photos are NOT scraped from Google Maps: that breaks
// Google's terms and its photos and ratings are not licensed for reuse.
//
// USED BY components/PlaceCard.jsx and PlacePreview.

const COMMONS = "https://commons.wikimedia.org/wiki/";

function fromCommonsFile(fileTitle) {
  // fileTitle looks like "File:Marikina City Hall.jpg"
  const name = fileTitle.replace(/^File:/i, "").trim();
  if (!name) return null;
  return {
    // Special:FilePath redirects to the actual image; ?width= asks for a small thumbnail.
    src: `${COMMONS}Special:FilePath/${encodeURIComponent(name)}?width=480`,
    credit: "Wikimedia Commons",
    page: `${COMMONS}${encodeURI("File:" + name)}`, // licence and author live on this page
  };
}

export function placePhoto(attrs = {}) {
  const commons = attrs.wikimedia_commons;
  if (commons && /^File:/i.test(commons)) return fromCommonsFile(commons);

  const image = attrs.image;
  if (!image) return null;

  const m = image.match(/commons\.wikimedia\.org\/wiki\/(File:[^?#]+)/i);
  if (m) return fromCommonsFile(decodeURIComponent(m[1]));

  // A direct image link. https only: http images are blocked on an https site anyway.
  if (/^https:\/\/\S+\.(jpe?g|png|webp)(\?\S*)?$/i.test(image)) {
    return { src: image, credit: "Link from OpenStreetMap", page: image };
  }
  return null;
}

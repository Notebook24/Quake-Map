// hours.js - turns an OSM `opening_hours` tag into text like "Open · Closes 5 PM"
// plus a 7-day table. USED BY components/PlaceCard.jsx (panel + hover preview).
//
// OSM stores hours as a mini-language ("Mo-Fr 08:00-17:00; Sa 08:00-12:00; PH off").
// The `opening_hours` package parses it. The country hint lets it understand "PH" (public
// holidays) for the Philippines. Times use the viewer's clock, which is right for users in PH.
// If a value can't be parsed we show it as plain text instead of hiding it.
import OpeningHours from "opening_hours";

const NOMINATIM = { address: { country_code: "ph", state: "Metro Manila" } };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function time(d) {
  const h24 = d.getHours();
  const m = d.getMinutes();
  return `${h24 % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h24 < 12 ? "AM" : "PM"}`;
}

// "5 PM" if it is today, otherwise "Fri 9 AM".
function when(d, now) {
  return d.toDateString() === now.toDateString() ? time(d) : `${DAYS[d.getDay()].slice(0, 3)} ${time(d)}`;
}

function weekRows(oh, now) {
  const rows = [];
  for (let i = 0; i < 7; i++) {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1);
    const iv = oh.getOpenIntervals(from, to);
    let text;
    if (!iv.length) text = "Closed";
    else if (iv.length === 1 && +iv[0][0] <= +from && +iv[0][1] >= +to) text = "Open 24 hours";
    else text = iv.map(([a, b]) => `${time(a)} – ${time(b)}`).join(", ");
    rows.push({ day: DAYS[from.getDay()], text, today: i === 0 });
  }
  return rows;
}

/** @returns null (no tag) or { status: "open"|"closed"|"unknown"|"raw", label, rows, note } */
export function hoursInfo(value, now = new Date()) {
  if (typeof value !== "string" || !value.trim()) return null;
  let oh;
  let holidaysIgnored = false;
  try {
    oh = new OpeningHours(value, NOMINATIM);
  } catch {
    // The package has no Philippine holiday list, so "PH off" fails. Drop PH rules and retry.
    const stripped = value.replace(/[;,]?\s*PH\b[^;]*/g, "").replace(/^[;,\s]+/, "").trim();
    try {
      if (!stripped || stripped === value) throw new Error("unparseable");
      oh = new OpeningHours(stripped, NOMINATIM);
      holidaysIgnored = true;
    } catch {
      return { status: "raw", label: value, rows: [] };
    }
  }
  if (oh.getUnknown(now)) return { status: "unknown", label: value, rows: [] };

  const next = oh.getNextChange(now);
  const rows = weekRows(oh, now);
  const note = holidaysIgnored ? "Public holiday hours not included" : null;
  if (oh.getState(now)) {
    return { status: "open", rows, note, label: next ? `Open · Closes ${when(next, now)}` : "Open 24 hours" };
  }
  return { status: "closed", rows, note, label: next ? `Closed · Opens ${when(next, now)}` : "Closed" };
}
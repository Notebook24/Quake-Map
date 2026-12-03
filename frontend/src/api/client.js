// client.js - the ONLY file that talks to the backend. Components never call fetch() directly.
// The API URL comes from VITE_API_URL (.env locally, Vercel dashboard when deployed).
const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

// FastAPI errors look like {"detail": "..."} (our own messages) or {"detail": [{loc, msg}, ...]}
// (input validation). Turn both into one readable line instead of "Request failed (422)".
function errorText(err, status) {
  if (typeof err.detail === "string") return err.detail;
  if (Array.isArray(err.detail) && err.detail.length) {
    return err.detail.map((d) => `${(d.loc ?? []).slice(1).join(".") || "input"}: ${d.msg}`).join("; ");
  }
  return `Request failed (${status})`;
}

async function request(path, { params, method = "GET", body } = {}) {
  const qs = params
    ? "?" + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString()
    : "";
  const res = await fetch(`${BASE}${path}${qs}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(errorText(err, res.status));
  }
  return res.json();
}

export const API_URL = BASE;
export const getAreas = () => request("/areas");
export const getFacilities = (area, type) => request("/facilities", { params: { area, type } });
export const getNearest = ({ lat, lon, type, mode, area }) =>
  request("/nearest", { params: { lat, lon, type, mode, area } });
export const getHazards = (area, hazard_type) => request("/hazards", { params: { area, hazard_type } });
export const getCoverage = (area, type, threshold_m) =>
  request("/coverage", { params: { area, type, threshold_m } });
export const geocode = (q, area) => request("/geocode", { params: { q, area } });
export const getRoute = (params) => request("/route", { params });
export const getCritical = (area) => request("/resilience/critical", { params: { area } });
export const blockRoads = (body) => request("/resilience/block", { method: "POST", body });
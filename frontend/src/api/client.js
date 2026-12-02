// client.js - the ONLY file that talks to the backend. Components never call fetch() directly.
// The API URL comes from VITE_API_URL (.env locally, Vercel dashboard when deployed).
const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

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
    // FastAPI errors look like {"detail": "..."}; show that message to the user.
    const err = await res.json().catch(() => ({}));
    throw new Error(typeof err.detail === "string" ? err.detail : `Request failed (${res.status})`);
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

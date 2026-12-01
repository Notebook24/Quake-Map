# API reference

Interactive version: run the backend and open `/docs`. All coordinates in responses are GeoJSON order `[lon, lat]`.
`area` defaults to `DEFAULT_AREA` when omitted.

| Method | Path | Parameters | Returns |
|---|---|---|---|
| GET | `/health` | | `{status: "ok"}` |
| GET | `/areas` | | list of study areas |
| GET | `/facilities` | `type`, `area?`, `limit?` | GeoJSON FeatureCollection of points. `type=evacuation` merges OSM shelters and your local list |
| GET | `/facilities/at-risk` | `area?`, `hazard_type?` | facilities inside hazard zones (from `precompute.py`) |
| GET | `/nearest` | `lat`, `lon`, `type?`, `mode?` (drive/walk), `area?`, `k?` | nearest facility by road, route GeoJSON, distance, minutes |
| GET | `/coverage` | `type?`, `threshold_m?`, `area?` | coverage-gap polygons (precomputed) |
| GET | `/hazards` | `hazard_type`, `area?` | hazard geometries |
| GET | `/resilience/critical` | `area?`, `limit?` | most critical road/bridge segments (precomputed) |
| POST | `/resilience/block` | JSON: `points[{lat,lon}]`, `facility_type?`, `mode?`, `area?` | who loses access if those roads close (live) |

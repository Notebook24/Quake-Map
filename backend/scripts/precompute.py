"""
precompute.py - runs the HEAVY analysis once and stores the results in PostGIS.

RUN (from backend/), after ingestion and build_graph:
    python -m scripts.precompute --area marikina --only all
    python -m scripts.precompute --area marikina --only coverage     # or: critical | risk

READS  : facilities, evacuation_centers, hazard_zones tables + the road graph file
WRITES : coverage_gaps, critical_segments, facility_risk tables
The API (GET /coverage, /resilience/critical, /facilities/at-risk) then just SELECTs these,
so users get answers in milliseconds instead of waiting for minutes of computation.

RE-RUN WHEN inputs change: new OSM data, new hazard layer, corrected evacuation centers,
or different thresholds. Old rows for the area are deleted first (no duplicates).

COVERAGE NOTE: when a facility type covers the WHOLE city at some distance, there are no gap
polygons to store. We then store one EMPTY polygon as a marker, so the API can tell
"checked, fully covered" apart from "never calculated".
"""
import argparse

import geopandas as gpd
from shapely.geometry import LineString, Polygon
from sqlalchemy import text

from app.config import get_area
from app.db import engine
from app.geo_utils import get_boundary
from app.services import coverage, resilience
from app.services.facilities import OSM_EVACUATION_TYPES
from app.services.graph import get_graph

COVERAGE_TYPES = [   # keep in sync with FACILITY_LAYERS in frontend/src/config/layers.js
    "hospital", "clinic", "pharmacy", "fire_station", "police", "evacuation", "school", "park", "fuel",
    "substation", "water_tower", "cell_tower", "supermarket", "warehouse", "helipad", "dam", "landmark",
]
THRESHOLDS_M = list(range(1000, 10001, 100))   # 1.0 .. 10.0 km, keep equal to COVERAGE_THRESHOLDS in layers.js
FAULT_BUFFER_M = 100   # PLACEHOLDER: how close to a fault trace counts as "at risk".
                       # Replace with the distance from official PHIVOLCS guidance.


def _points(area: str, ftype: str) -> gpd.GeoDataFrame:
    """All points of a type (evacuation = OSM shelters + your local list) as a GeoDataFrame."""
    types = OSM_EVACUATION_TYPES if ftype == "evacuation" else [ftype]
    q = "SELECT geom FROM facilities WHERE area = :a AND type = ANY(:t)"
    if ftype == "evacuation":
        q += " UNION ALL SELECT geom FROM evacuation_centers WHERE area = :a"
    return gpd.read_postgis(text(q), engine, geom_col="geom", params={"a": area, "t": types})


def run_coverage(area: str) -> None:
    utm = get_area(area)["utm_epsg"]
    boundary = get_boundary(area)
    city_area = boundary.to_crs(utm).geometry.union_all().area
    rows = []
    for ftype in COVERAGE_TYPES:
        pts = _points(area, ftype)
        if pts.empty:
            print(f"  (no '{ftype}' points, skipping)")
            continue
        print(f"  {ftype}: {len(pts)} point(s)")
        covered = False   # once the whole city is covered at distance d, every larger distance is too
        for t in THRESHOLDS_M:
            geom = Polygon()   # EMPTY = "calculated, nothing uncovered"
            if not covered:
                gap = coverage.buffer_gaps(pts, boundary, t, utm)
                gap = gap[~gap.geometry.is_empty]
                if len(gap):
                    geom = gap.geometry.union_all()
                    if t % 1000 == 0:   # print only whole kilometres, not all 91 steps
                        pct = 100 * gap.to_crs(utm).geometry.area.sum() / city_area
                        print(f"      within {t // 1000} km: {pct:4.1f}% of the city is NOT covered")
                else:
                    covered = True
                    print(f"      within {t / 1000:.1f} km and farther: whole city covered")
            rows.append({"area": area, "facility_type": ftype, "threshold_m": t, "geom": geom})
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM coverage_gaps WHERE area = :a"), {"a": area})
    if rows:
        gpd.GeoDataFrame(rows, geometry="geom", crs=4326).to_postgis(
            "coverage_gaps", engine, if_exists="append", index=False)
    print(f"[coverage] wrote {len(rows)} row(s)")


def run_critical(area: str) -> None:
    G = get_graph(area, "drive")
    segs = resilience.critical_segments(G, top_n=50)
    rows = [{"area": area, "osm_u": s["u"], "osm_v": s["v"], "name": s["name"], "kind": s["kind"],
             "score": s["score"], "geom": LineString(s["coords"])} for s in segs]
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM critical_segments WHERE area = :a"), {"a": area})
    if rows:
        gpd.GeoDataFrame(rows, geometry="geom", crs=4326).to_postgis(
            "critical_segments", engine, if_exists="append", index=False)
    print(f"[critical] wrote {len(rows)} segments ({sum(r['kind'] == 'bridge' for r in rows)} bridges)")


def run_risk(area: str) -> None:
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM facility_risk WHERE facility_id IN "
                          "(SELECT id FROM facilities WHERE area = :a)"), {"a": area})
        # Polygons: distance 0 means 'inside/touching'. Lines (faults): within FAULT_BUFFER_M.
        res = conn.execute(text("""
            INSERT INTO facility_risk (facility_id, hazard_type, severity)
            SELECT f.id, h.hazard_type, h.severity
            FROM facilities f
            JOIN hazard_zones h ON h.area = f.area
             AND ST_DWithin(f.geom::geography, h.geom::geography,
                            CASE WHEN GeometryType(h.geom) ILIKE '%LINE%' THEN :fb ELSE 0 END)
            WHERE f.area = :a
        """), {"a": area, "fb": FAULT_BUFFER_M})
    print(f"[risk] flagged {res.rowcount} facility/hazard pairs")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True)
    ap.add_argument("--only", choices=["coverage", "critical", "risk", "all"], default="all")
    a = ap.parse_args()
    if a.only in ("coverage", "all"):
        run_coverage(a.area)
    if a.only in ("critical", "all"):
        run_critical(a.area)
    if a.only in ("risk", "all"):
        run_risk(a.area)
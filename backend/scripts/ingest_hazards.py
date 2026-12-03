"""
ingest_hazards.py - hazard files (PHIVOLCS / GeoRisk PH) -> PostGIS.

RUN (from backend/):
    python -m scripts.ingest_hazards --area marikina --file ../data/raw/wvf_trace.shp \
        --hazard-type fault --source "PHIVOLCS"
    python -m scripts.ingest_hazards --area marikina --file ../data/raw/liquefaction.geojson \
        --hazard-type liquefaction --severity-column lccode --source "GeoRisk PH"
    python -m scripts.ingest_hazards --area marikina --file ../data/raw/landslide_marikina.geojson \
        --hazard-type earthquake_landslide --severity-column eilclass \
        --severity-map "01=low,02=moderate,03=high" --source "PHIVOLCS via GeoRisk PH"

You download the file yourself (check each source's terms of use first) and put it in data/raw/.
Every source has different columns: open the file in QGIS or GeoPandas first, find the column that
holds the susceptibility level, and pass it as --severity-column. If its values are codes, say what
they mean with --severity-map (it overrides the defaults below for this run).

--hazard-type is a label that must match the layer `id` in frontend/src/config/layers.js
(HAZARD_LAYERS) and the key in HAZARD_NAMES in frontend/src/utils/place.js.

PIPELINE: read -> reproject to 4326 -> CUT to the city's bounding box -> THIN + REPAIR -> exact clip -> normalize severity -> load.
Each stage prints how long it took, so if something is slow you can see exactly which step.

WHY THIN BEFORE REPAIRING
    Exported hazard polygons can have hundreds of thousands of tiny vertices and cross themselves.
    Repairing (make_valid) such a shape is extremely slow (20k vertices ~ 17 s, 60k ~ minutes+), while
    thinning it first takes under a second. --simplify 0.00005 is ~5 m: invisible on a city map and
    far finer than the hazard data's real accuracy. Use --simplify 0 to turn it off.

USED BY THE API through the hazard_zones table (GET /hazards) and precompute.py (facility_risk).
"""
import argparse
import time

import geopandas as gpd
import shapely
from sqlalchemy import text

from app.db import engine
from app.geo_utils import get_boundary

POLYGONAL = ["Polygon", "MultiPolygon"]

# Map the many label spellings into three. EXTEND THIS after inspecting your file's real values.
SEVERITY_MAP = {
    "very high": "high", "high": "high",
    "moderate": "moderate", "medium": "moderate",
    "low": "low", "very low": "low",
    # PHIVOLCS liquefaction codes (lccode), from the GeoRisk PH service legend
    "04": "high", "07": "high",          # High Potential / Highly Susceptible
    "03": "moderate", "06": "moderate",  # Moderate Potential / Moderately Susceptible
    "02": "low", "05": "low",            # Low Potential / Least Susceptible
}

_t0 = time.time()


def stage(msg: str) -> None:
    print(f"[{time.time() - _t0:6.1f}s] {msg}", flush=True)


def _norm(value) -> str:
    """Comparable form of a label: '03', '3', 3 and ' 3 ' all become '3'; 'High ' becomes 'high'."""
    s = str(value).strip().lower()
    return str(int(s)) if s.isdigit() else s


def build_severity_map(override_spec: str | None) -> dict[str, str]:
    """Defaults + the --severity-map override ('01=low,02=moderate,03=high'); the override wins."""
    mapping = {_norm(k): v for k, v in SEVERITY_MAP.items()}
    for pair in filter(None, (override_spec or "").split(",")):
        key, _, label = pair.partition("=")
        if not label:
            raise SystemExit(f"Bad --severity-map entry '{pair}'. Use code=label, e.g. 01=low,02=moderate,03=high")
        mapping[_norm(key)] = label.strip().lower()
    return mapping


def vertex_count(gdf: gpd.GeoDataFrame) -> int:
    return int(shapely.get_num_coordinates(gdf.geometry.to_numpy()).sum())


def cut_to_box(gdf: gpd.GeoDataFrame, bounds, pad: float = 0.01) -> gpd.GeoDataFrame:
    """
    Throw away everything outside a rectangle around the city (pad 0.01 deg ~ 1 km).
    Uses shapely.clip_by_rect, which is fast (linear time) and does NOT crash on invalid shapes,
    unlike gpd.clip. Hazard files often cover a whole region (millions of vertices) but we only
    need the city, so doing this FIRST turns an impossible repair job into a tiny one.
    The result may be slightly 'dirty' along the rectangle edge; the exact clip later removes that.
    """
    minx, miny, maxx, maxy = bounds
    cut = shapely.clip_by_rect(gdf.geometry.to_numpy(), minx - pad, miny - pad, maxx + pad, maxy + pad)
    gdf = gdf.copy()
    gdf["geometry"] = gpd.GeoSeries(cut, index=gdf.index, crs=gdf.crs)
    return gdf[~gdf.geometry.is_empty]


def repair(gdf: gpd.GeoDataFrame, tolerance: float = 0.0) -> gpd.GeoDataFrame:
    """
    1. thin out vertices (Douglas-Peucker, `tolerance` in degrees)  - fast, even on broken shapes
    2. make_valid(): fixes self-touching rings, zero-length segments, bow-ties
    3. split collections into single parts and drop empty / stray-line leftovers
    Clipping an invalid shape crashes with 'GEOSException: TopologyException'.
    """
    had_polygons = gdf.geom_type.isin(POLYGONAL).any()
    gdf = gdf.copy()
    if tolerance > 0:
        gdf["geometry"] = gdf.geometry.simplify(tolerance, preserve_topology=False)
    gdf["geometry"] = gdf.geometry.make_valid()
    gdf = gdf.explode(index_parts=False)
    gdf = gdf[~gdf.geometry.is_empty]
    if had_polygons:  # a repair can leave stray lines/points: those aren't hazard areas
        gdf = gdf[gdf.geom_type.isin(POLYGONAL)]
    return gdf


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True)
    ap.add_argument("--file", required=True, help="shapefile / GeoJSON / GeoPackage path")
    ap.add_argument("--hazard-type", required=True,
                    help="fault | liquefaction | earthquake_landslide | ... (must match layers.js)")
    ap.add_argument("--severity-column", default=None)
    ap.add_argument("--source", default=None)
    ap.add_argument("--severity-map", default=None,
                    help='override labels for this file, e.g. "01=low,02=moderate,03=high"')
    ap.add_argument("--simplify", type=float, default=0.00005,
                    help="thinning tolerance in degrees (~5 m). 0 = off. Default 0.00005")
    args = ap.parse_args()

    stage(f"Reading {args.file} ...")
    gdf = gpd.read_file(args.file)
    stage(f"Read {len(gdf)} features, CRS={gdf.crs}, {vertex_count(gdf):,} vertices")
    if gdf.crs is None:
        raise SystemExit("File has no CRS. Set it manually (e.g. gdf.set_crs(...)) after checking the source docs.")
    gdf = gdf.to_crs(4326)

    stage(f"Getting the {args.area} boundary (first run downloads it, then it's cached) ...")
    boundary = get_boundary(args.area).copy()
    boundary["geometry"] = boundary.geometry.make_valid()

    # Big hazard files cover a whole region. Drop everything far from the city BEFORE the slow steps.
    stage("Cutting away everything outside the city's bounding box ...")
    gdf = cut_to_box(gdf, boundary.total_bounds)
    stage(f"Kept {len(gdf)} feature(s), {vertex_count(gdf):,} vertices near {args.area}")
    if gdf.empty:
        raise SystemExit("Nothing is near the study area. Check the file covers it and its CRS is right.")

    invalid = int((~gdf.is_valid).sum())
    stage(f"{invalid} invalid shape(s). Thinning (tolerance {args.simplify}) and repairing ...")
    gdf = repair(gdf, args.simplify)
    stage(f"Repaired: {len(gdf)} part(s), {vertex_count(gdf):,} vertices")

    stage("Clipping exactly to the city outline ...")
    gdf = repair(gpd.clip(gdf, boundary))
    stage(f"{len(gdf)} feature(s) inside {args.area}")
    if gdf.empty:
        raise SystemExit("Nothing overlaps the study area. Check the file covers it and its CRS is right.")

    out = gdf[["geometry"]].copy()
    if args.severity_column:
        if args.severity_column not in gdf.columns:
            raise SystemExit(f"No column '{args.severity_column}'. Columns are: {', '.join(gdf.columns)}")
        mapping = build_severity_map(args.severity_map)
        raw = gdf[args.severity_column]
        out["severity"] = raw.map(lambda v: mapping.get(_norm(v), _norm(v)))
        print("Severity values:", out["severity"].value_counts().to_dict())
        unknown = sorted({_norm(v) for v in raw} - set(mapping))
        if unknown:
            print(f"  WARNING: unmapped values kept as-is: {unknown}. Add them with --severity-map.")
    else:
        out["severity"] = None
    out["hazard_type"] = args.hazard_type
    out["area"] = args.area
    out["source"] = args.source
    out = out.rename_geometry("geom")

    stage("Writing to the database ...")
    with engine.begin() as conn:  # replace only this hazard type for this area
        conn.execute(text("DELETE FROM hazard_zones WHERE area = :a AND hazard_type = :h"),
                     {"a": args.area, "h": args.hazard_type})
    out.to_postgis("hazard_zones", engine, if_exists="append", index=False)
    stage(f"Loaded {len(out)} rows into hazard_zones. Re-run precompute.py to refresh at-risk facilities.")


if __name__ == "__main__":
    main()
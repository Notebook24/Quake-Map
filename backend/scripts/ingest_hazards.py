"""
ingest_hazards.py - hazard files (PHIVOLCS / GeoRisk PH) -> PostGIS.

RUN (from backend/):
    python -m scripts.ingest_hazards --area marikina --file data/raw/wvf_trace.shp \
        --hazard-type fault --source "PHIVOLCS"
    python -m scripts.ingest_hazards --area marikina --file data/raw/liquefaction.geojson \
        --hazard-type liquefaction --severity-column LIQ_SUSC --source "GeoRisk PH"

You download the file yourself (check each source's terms of use first) and put it in data/raw/.
Every source has different columns, so open the file in QGIS or GeoPandas first and find the
column that holds the susceptibility level, then pass it as --severity-column.

PIPELINE: read -> reproject to 4326 -> clip to the city -> normalize severity labels -> load.
USED BY THE API through the hazard_zones table (GET /hazards) and precompute.py (facility_risk).
"""
import argparse

import geopandas as gpd
from sqlalchemy import text

from app.db import engine
from app.geo_utils import get_boundary

# Map the many label spellings into three. EXTEND THIS after inspecting your file's real values.
SEVERITY_MAP = {
    "very high": "high", "high": "high",
    "moderate": "moderate", "medium": "moderate",
    "low": "low", "very low": "low",
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True)
    ap.add_argument("--file", required=True, help="shapefile / GeoJSON / GeoPackage path")
    ap.add_argument("--hazard-type", required=True, help="fault | liquefaction | ground_shaking | ...")
    ap.add_argument("--severity-column", default=None)
    ap.add_argument("--source", default=None)
    args = ap.parse_args()

    gdf = gpd.read_file(args.file)
    print(f"Read {len(gdf)} features, CRS={gdf.crs}")
    if gdf.crs is None:
        raise SystemExit("File has no CRS. Set it manually (e.g. gdf.set_crs(...)) after checking the source docs.")
    gdf = gdf.to_crs(4326)

    # Keep only what touches the study area (hazard files are often national or regional).
    gdf = gpd.clip(gdf, get_boundary(args.area))
    gdf = gdf[~gdf.geometry.is_empty]
    print(f"{len(gdf)} features inside {args.area}")

    out = gdf[["geometry"]].copy()
    if args.severity_column:
        raw = gdf[args.severity_column].astype(str).str.strip().str.lower()
        out["severity"] = raw.map(SEVERITY_MAP).fillna(raw)
        print("Severity values:", out["severity"].value_counts().to_dict())
    else:
        out["severity"] = None
    out["hazard_type"] = args.hazard_type
    out["area"] = args.area
    out["source"] = args.source
    out = out.rename_geometry("geom")

    with engine.begin() as conn:  # replace only this hazard type for this area
        conn.execute(text("DELETE FROM hazard_zones WHERE area = :a AND hazard_type = :h"),
                     {"a": args.area, "h": args.hazard_type})
    out.to_postgis("hazard_zones", engine, if_exists="append", index=False)
    print(f"Loaded {len(out)} rows into hazard_zones. Re-run precompute.py to refresh at-risk facilities.")


if __name__ == "__main__":
    main()

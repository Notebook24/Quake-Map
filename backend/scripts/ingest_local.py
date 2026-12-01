"""
ingest_local.py - your hand-collected evacuation centers (CSV) -> PostGIS.

RUN (from backend/):
    python -m scripts.ingest_local --area marikina --file ../data/local/evacuation_centers_marikina.csv

CSV COLUMNS
    required : name, lat, lon
    optional : barangay, capacity, verified (true/false), source (e.g. "Marikina CDRRMO")

OSM is often incomplete for evacuation centers, so get an official list from the LGU/MDRRMO
or DSWD and keep it here. The API merges these with OSM shelters/assembly points into one
'evacuation' layer (services/facilities.py).

PIPELINE: read CSV -> validate (bad coordinates are REPORTED and skipped) -> load.
"""
import argparse

import geopandas as gpd
import pandas as pd
from sqlalchemy import text

from app.db import engine
from app.geo_utils import get_boundary


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True)
    ap.add_argument("--file", required=True)
    args = ap.parse_args()

    df = pd.read_csv(args.file)
    missing = {"name", "lat", "lon"} - set(df.columns)
    if missing:
        raise SystemExit(f"CSV is missing required columns: {sorted(missing)}")
    if df.empty:
        raise SystemExit("CSV has no rows yet. Add your evacuation centers and re-run.")

    df["lat"] = pd.to_numeric(df["lat"], errors="coerce")
    df["lon"] = pd.to_numeric(df["lon"], errors="coerce")
    for col, default in (("barangay", None), ("capacity", None), ("source", "local"), ("verified", "false")):
        if col not in df.columns:
            df[col] = default
    df["source"] = df["source"].fillna("local")
    df["capacity"] = pd.to_numeric(df["capacity"], errors="coerce").astype("Int64")
    df["verified"] = df["verified"].astype(str).str.strip().str.lower().isin(["true", "1", "yes", "y"])

    gdf = gpd.GeoDataFrame(df, geometry=gpd.points_from_xy(df["lon"], df["lat"]), crs=4326)

    # Validate: coordinates present and inside the city (small buffer for edge cases).
    inside = get_boundary(args.area).geometry.union_all().buffer(0.002)
    ok = df["lat"].notna() & df["lon"].notna() & gdf.geometry.within(inside)
    for _, row in df[~ok].iterrows():
        print(f"  SKIPPED (missing or outside {args.area}): {row['name']} ({row['lat']}, {row['lon']})")
    gdf = gdf[ok]

    out = gdf[["name", "barangay", "capacity", "source", "verified", "geometry"]].copy()
    out["area"] = args.area
    out = out.rename_geometry("geom")

    with engine.begin() as conn:  # replace only the sources present in this file
        conn.execute(text("DELETE FROM evacuation_centers WHERE area = :a AND source = ANY(:s)"),
                     {"a": args.area, "s": out["source"].unique().tolist()})
    out.to_postgis("evacuation_centers", engine, if_exists="append", index=False)
    print(f"Loaded {len(out)} evacuation centers ({int((~ok).sum())} skipped).")


if __name__ == "__main__":
    main()

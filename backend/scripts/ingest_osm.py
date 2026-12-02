"""
ingest_osm.py - OpenStreetMap -> PostGIS (facilities and barangay boundaries).

RUN (from backend/):
    python -m scripts.ingest_osm --area marikina --what all
    python -m scripts.ingest_osm --area marikina --what facilities
    python -m scripts.ingest_osm --area marikina --what barangays

PIPELINE:  Fetch (OSMnx/Overpass) -> Clean -> Transform (polygons -> points) -> Load (PostGIS)

USED BY THE API through the `facilities` and `barangays` tables.
Re-running is safe: old OSM rows for that area are deleted first (no duplicates).

TO ADD A NEW FACILITY TYPE: add one line to TAG_RULES, then re-run. Also add it to
frontend/src/config/layers.js so it appears in the UI.
"""
import argparse
import json

import geopandas as gpd
import osmnx as ox
from shapely.geometry import MultiPolygon
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import JSONB

from app.config import get_area
from app.db import engine
from app.geo_utils import with_retries

# (OSM key, OSM value, our type label). First match wins.
# Check tag meanings on wiki.openstreetmap.org and verify coverage on overpass-turbo.eu.
TAG_RULES = [
    ("amenity", "hospital", "hospital"),
    ("amenity", "clinic", "clinic"),
    ("amenity", "pharmacy", "pharmacy"),
    ("amenity", "fire_station", "fire_station"),
    ("amenity", "police", "police"),
    ("amenity", "school", "school"),
    ("amenity", "college", "school"),
    ("amenity", "university", "school"),
    ("amenity", "shelter", "shelter"),
    ("emergency", "assembly_point", "assembly_point"),
    ("amenity", "townhall", "townhall"),            # barangay/city halls: evacuation candidates
    ("amenity", "fuel", "fuel"),
    ("power", "substation", "substation"),
    ("man_made", "water_tower", "water_tower"),
    ("man_made", "water_works", "water_works"),
    ("man_made", "mast", "cell_tower"),
    ("tower:type", "communication", "cell_tower"),
    ("shop", "supermarket", "supermarket"),
    ("building", "warehouse", "warehouse"),
    ("leisure", "park", "park"),
    ("aeroway", "helipad", "helipad"),
    ("waterway", "dam", "dam"),
    ("tourism", "attraction", "landmark"),
]


# OSM tags copied into facilities.attributes (JSONB). They feed the place card in the UI
# (address, photo, contact info). Mappers differ: the barangay may be addr:barangay or addr:suburb,
# so both are kept. Add more keys here, re-run, and use them in frontend/src/utils/place.js.
ATTR_KEYS = [
    "addr:housenumber", "addr:street", "addr:barangay", "addr:suburb", "addr:city",
    "addr:province", "addr:postcode",
    "image", "wikimedia_commons", "wikidata",          # photos (see frontend/src/utils/photo.js)
    "phone", "contact:phone", "website", "contact:website", "opening_hours",
    "wheelchair", "operator", "capacity", "description",
]


def _attributes(row) -> dict:
    """The non-empty ATTR_KEYS tags of one OSM feature, e.g. {'addr:street': 'Shoe Ave'}."""
    out = {}
    for key in ATTR_KEYS:
        value = row.get(key)
        if isinstance(value, str) and value.strip():
            out[key] = value.strip()
    return out


def _tag_query() -> dict:
    """TAG_RULES -> {'amenity': ['hospital', ...], 'power': ['substation'], ...} for OSMnx."""
    tags: dict[str, list[str]] = {}
    for key, value, _ in TAG_RULES:
        tags.setdefault(key, []).append(value)
    return tags


def _classify(row) -> str | None:
    for key, value, label in TAG_RULES:
        if str(row.get(key)) == value:
            return label
    return None


def ingest_facilities(area: str) -> None:
    cfg = get_area(area)
    print(f"[facilities] fetching OSM features for {cfg['name']} ...")
    gdf = with_retries(ox.features_from_place, cfg["name"], _tag_query())

    # The index is (element type, id), e.g. ('node', 123). Turn it into "node/123".
    idx = gdf.index.to_frame(index=False)
    gdf = gdf.reset_index(drop=True)
    gdf["osm_id"] = idx.iloc[:, 0].astype(str) + "/" + idx.iloc[:, 1].astype(str)

    gdf["type"] = gdf.apply(_classify, axis=1)
    gdf = gdf[gdf["type"].notna()].copy()
    if "name" not in gdf.columns:
        gdf["name"] = None

    # Hospitals etc. are often building polygons; the map needs one point each.
    # representative_point() is guaranteed to lie INSIDE the shape (a centroid may not).
    gdf["geometry"] = gdf.geometry.representative_point()
    # GeoPandas bulk-loads with COPY, which needs real JSON text (a Python dict would be
    # written with single quotes and PostgreSQL would reject it), so dump each dict to a string.
    gdf["attributes"] = [json.dumps(_attributes(r)) for _, r in gdf.iterrows()]

    out = gdf[["osm_id", "name", "type", "attributes", "geometry"]].copy()
    out["area"] = area
    out["source"] = "osm"
    out = out.drop_duplicates("osm_id").set_crs(4326, allow_override=True).rename_geometry("geom")

    with engine.begin() as conn:
        conn.execute(text("DELETE FROM facilities WHERE area = :a AND source = 'osm'"), {"a": area})
    out.to_postgis("facilities", engine, if_exists="append", index=False, dtype={"attributes": JSONB})

    print(f"[facilities] loaded {len(out)} rows:")
    print(out["type"].value_counts().to_string())


def ingest_barangays(area: str) -> None:
    cfg = get_area(area)
    print(f"[barangays] fetching admin_level=10 boundaries for {cfg['name']} ...")
    # In the Philippines, barangays are OSM admin_level 10. Check the count against the
    # official number (Marikina has 16). If it's wrong, load PSA boundaries instead.
    gdf = with_retries(ox.features_from_place, cfg["name"], {"boundary": "administrative", "admin_level": "10"})
    gdf = gdf[gdf.geometry.geom_type.isin(["Polygon", "MultiPolygon"])].copy()
    if gdf.empty:
        print("[barangays] none found in OSM. Use an official boundary file instead.")
        return
    if "name" not in gdf.columns:
        gdf["name"] = None

    gdf["geometry"] = gdf.geometry.apply(lambda g: MultiPolygon([g]) if g.geom_type == "Polygon" else g)
    out = gdf[["name", "geometry"]].copy()
    out["area"] = area
    out = out.set_crs(4326, allow_override=True).rename_geometry("geom")

    with engine.begin() as conn:
        conn.execute(text("DELETE FROM barangays WHERE area = :a"), {"a": area})
    out.to_postgis("barangays", engine, if_exists="append", index=False)
    print(f"[barangays] loaded {len(out)} rows (population is empty until you add WorldPop/PSA data)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True)
    ap.add_argument("--what", choices=["facilities", "barangays", "all"], default="all")
    args = ap.parse_args()
    if args.what in ("facilities", "all"):
        ingest_facilities(args.area)
    if args.what in ("barangays", "all"):
        ingest_barangays(args.area)

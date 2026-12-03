"""
geo_utils.py - small shared helpers.

USED BY
    - routers/*.py                : feature_collection() / feature() build GeoJSON replies
    - scripts/ingest_*.py, precompute.py : get_boundary() = the city outline
"""
import json
import time
from functools import lru_cache

import geopandas as gpd
import osmnx as ox
import requests
from osmnx._errors import ResponseStatusCodeError

from app.config import PROJECT_ROOT, get_area


def feature(geometry, properties: dict) -> dict:
    """One GeoJSON Feature. `geometry` may be a GeoJSON string (from ST_AsGeoJSON) or a dict."""
    if isinstance(geometry, str):
        geometry = json.loads(geometry)
    return {"type": "Feature", "geometry": geometry, "properties": properties}


def feature_collection(features: list[dict]) -> dict:
    return {"type": "FeatureCollection", "features": features}


@lru_cache(maxsize=8)
def get_boundary(area: str) -> gpd.GeoDataFrame:
    """
    The city polygon (EPSG:4326). The first call geocodes the place name from areas.yaml with
    Nominatim (needs internet, can hang on a bad connection) and SAVES the result to
    data/processed/<area>/boundary.geojson; every later call reads that file, so scripts don't
    depend on the network again. Delete the file to force a fresh download.
    Used to clip hazard files, validate evacuation-center coordinates and compute coverage gaps.
    """
    cache = PROJECT_ROOT / "data" / "processed" / area / "boundary.geojson"
    if cache.exists():
        return gpd.read_file(cache).to_crs(4326)[["geometry"]]

    print(f"Downloading the {area} boundary from Nominatim ...", flush=True)
    ox.settings.requests_timeout = 60   # fail after 60 s instead of waiting minutes on a stalled connection
    gdf = with_retries(ox.geocode_to_gdf, get_area(area)["name"], tries=3, wait=10)
    gdf = gdf[["geometry"]].to_crs(4326)
    cache.parent.mkdir(parents=True, exist_ok=True)
    gdf.to_file(cache, driver="GeoJSON")
    return gdf


def with_retries(fn, *args, tries: int = 5, wait: int = 20, **kwargs):
    """
    Call fn(*args); if the public Overpass server is busy (502/504/429) or the network
    hiccups (TLS timeout, dropped connection), wait and retry with doubling delays
    (20s, 40s, 80s, 160s). USED BY scripts/ingest_osm.py and scripts/build_graph.py.
    """
    for attempt in range(1, tries + 1):
        try:
            return fn(*args, **kwargs)
        except (ResponseStatusCodeError, requests.exceptions.RequestException) as e:
            if attempt == tries:
                raise
            delay = wait * 2 ** (attempt - 1)
            print(f"  Download failed ({type(e).__name__}). Retry {attempt}/{tries - 1} in {delay}s ...")
            time.sleep(delay)
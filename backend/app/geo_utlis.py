"""
geo_utils.py - small shared helpers.

USED BY
    - routers/*.py                : feature_collection() / feature() build GeoJSON replies
    - scripts/ingest_*.py, precompute.py : get_boundary() = the city outline
"""
import json
from functools import lru_cache

import geopandas as gpd
import osmnx as ox

from app.config import get_area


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
    The city polygon (EPSG:4326), geocoded from the place name in areas.yaml.
    Used to clip hazard files, validate evacuation-center coordinates and
    compute coverage gaps. Needs internet (Nominatim); scripts only, never the live API.
    """
    gdf = ox.geocode_to_gdf(get_area(area)["name"])
    return gdf[["geometry"]].to_crs(4326)

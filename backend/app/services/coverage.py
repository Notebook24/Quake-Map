"""
coverage.py - "which parts of the city have NO facility nearby?"

WHAT IT DOES
    Two ways to define "nearby":
      buffer_gaps()  straight-line radius (e.g. 2 km). Fast and simple.
      network_gaps() reachable by road within N minutes. More realistic.
    Both return the part of the city NOT covered, as a GeoDataFrame in lat/lon.

USED BY
    scripts/precompute.py ONLY. Results are saved to the coverage_gaps table
    and the API just reads them (GET /coverage). It never runs live.

WHY UTM?
    Buffers need metres. Lat/lon is in degrees, so we temporarily project to
    UTM zone 51N (EPSG:32651, right for Luzon), then convert back to 4326.
"""
import geopandas as gpd
import networkx as nx
from shapely.geometry import Point


def _to_gdf(geom, crs) -> gpd.GeoDataFrame:
    return gpd.GeoDataFrame([{"geometry": geom}], crs=crs).to_crs(4326)


def buffer_gaps(facilities: gpd.GeoDataFrame, boundary: gpd.GeoDataFrame,
                threshold_m: float, utm_epsg: int) -> gpd.GeoDataFrame:
    """City minus 'everything within threshold_m (straight line) of a facility'."""
    city = boundary.to_crs(utm_epsg).geometry.union_all()
    served = facilities.to_crs(utm_epsg).geometry.buffer(threshold_m).union_all()
    return _to_gdf(city.difference(served), utm_epsg)


def network_gaps(G: nx.MultiDiGraph, facility_nodes: list[int], boundary: gpd.GeoDataFrame,
                 minutes: float, utm_epsg: int, slowdown: float = 1.0,
                 node_radius_m: float = 150) -> gpd.GeoDataFrame:
    """
    City minus 'places from which a facility is reachable within `minutes` by road'.
    We search BACKWARDS from the facilities (reverse graph) because the question
    is "can people get TO it", which matters with one-way streets.
    """
    reverse = G.reverse(copy=False)
    cutoff = minutes * 60.0 / slowdown  # undo the slowdown so the limit is in free-flow seconds
    reach = nx.multi_source_dijkstra_path_length(reverse, facility_nodes, cutoff=cutoff, weight="travel_time")

    pts = gpd.GeoDataFrame(
        geometry=[Point(G.nodes[n]["x"], G.nodes[n]["y"]) for n in reach], crs=4326
    ).to_crs(utm_epsg)
    # Approximation: every reachable intersection "covers" ~150 m around it.
    served = pts.geometry.buffer(node_radius_m).union_all()
    city = boundary.to_crs(utm_epsg).geometry.union_all()
    return _to_gdf(city.difference(served), utm_epsg)

"""
graph.py - owns the road graph in memory.

WHAT IT DOES
    1. Loads the saved graph file (data/graphs/<area>_<mode>.graphml) once and
       keeps it in a dictionary, so no request ever rebuilds it.
    2. Snaps lat/lon points to the nearest intersection (node) or road (edge),
       because routing only works between graph nodes, not arbitrary points.

THE FILE IS CREATED BY
    scripts/build_graph.py (run once per area and mode; re-run to refresh roads).

USED BY
    - main.py               : preload() at startup
    - routers/nearest.py    : get_graph, snap_many, snap_to_node
    - routers/resilience.py : get_graph, snap_to_edges
    - scripts/precompute.py : get_graph
    graph.py does NOT calculate routes; routing.py / coverage.py / resilience.py do.

MISSING GRAPH
    GraphNotFound carries a SHORT MESSAGE FOR USERS (the routers send it to the browser as-is).
    The developer instructions (which command to run) go to the server log instead.
"""
import logging

import networkx as nx
import osmnx as ox

from app.config import AREAS, settings

log = logging.getLogger(__name__)

# {(area, mode): graph}. Memory note: Marikina is small; all of NCR is not.
_graphs: dict[tuple[str, str], nx.MultiDiGraph] = {}

_MODE_WORD = {"drive": "driving", "walk": "walking"}


class GraphNotFound(Exception):
    """The .graphml file hasn't been built yet. str(e) is safe to show to users."""


def graph_path(area: str, mode: str):
    return settings.graph_dir / f"{area}_{mode}.graphml"


def load_graph(area: str, mode: str = "drive") -> nx.MultiDiGraph:
    path = graph_path(area, mode)
    if not path.exists():
        # Developer hint goes to the server log; the user gets a plain sentence.
        log.warning("No graph at %s. Build it: python -m scripts.build_graph --area %s --mode %s",
                    path, area, mode)
        place = AREAS.get(area, {}).get("city") or area
        other = "driving" if mode == "walk" else "walking"
        raise GraphNotFound(
            f"No data for {_MODE_WORD.get(mode, mode)} in {place} yet. "
            f"Try {other} instead, or check back later."
        )
    log.info("Loading graph %s", path)
    G = ox.load_graphml(path)
    _graphs[(area, mode)] = G
    return G


def get_graph(area: str, mode: str = "drive") -> nx.MultiDiGraph:
    """Return the cached graph, loading it on first use (lazy)."""
    if mode not in ("drive", "walk"):
        raise ValueError("mode must be 'drive' or 'walk'")
    G = _graphs.get((area, mode))
    return G if G is not None else load_graph(area, mode)


def preload(area: str) -> None:
    """Called at startup so the first user doesn't wait for the graph to load."""
    load_graph(area, "drive")


def snap_to_node(G: nx.MultiDiGraph, lat: float, lon: float) -> int:
    """Nearest intersection to a point. NOTE: osmnx wants X=longitude, Y=latitude."""
    return int(ox.distance.nearest_nodes(G, X=lon, Y=lat))


def snap_many(G: nx.MultiDiGraph, points: list[tuple[float, float]]) -> list[int]:
    """Snap many (lat, lon) points at once (faster than looping snap_to_node)."""
    if not points:
        return []
    lats, lons = zip(*points)
    return [int(n) for n in ox.distance.nearest_nodes(G, X=list(lons), Y=list(lats))]


def snap_to_edges(G: nx.MultiDiGraph, points: list[tuple[float, float]]) -> list[tuple[int, int]]:
    """Nearest road segment (u, v) to each clicked (lat, lon). Used by 'block this road'."""
    lats, lons = zip(*points)
    edges = ox.distance.nearest_edges(G, X=list(lons), Y=list(lats))
    return [(int(u), int(v)) for u, v, _key in edges]


def node_latlon(G: nx.MultiDiGraph, node: int) -> tuple[float, float]:
    return G.nodes[node]["y"], G.nodes[node]["x"]
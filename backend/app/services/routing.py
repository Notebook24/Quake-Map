"""
routing.py - shortest paths and travel times on the road graph.

WHAT IT DOES
    Given graph nodes, finds the fastest path (weighted by travel_time),
    returns it as GeoJSON with distance and minutes, and can pick the best of
    several candidate facilities.

USED BY
    - routers/nearest.py  (GET /nearest)
    - services/resilience.py (re-uses edge_geometry)
    Pure functions on a graph: no database and no settings, so tests can run
    them on a tiny fake graph (tests/test_nearest.py).

IMPORTANT CAVEATS
    * travel_time is free-flow from OSM speed tags/defaults. Pass slowdown > 1
      to model congestion after a disaster. It is an ESTIMATE, not live traffic.
"""
import networkx as nx


def edge_geometry(G: nx.MultiDiGraph, u: int, v: int):
    """
    Pick the fastest of the parallel edges u->v and return
    (coords [(lon, lat), ...], length_m, seconds).
    Curvy roads carry a 'geometry'; straight ones are just node-to-node.
    """
    data = min(G.get_edge_data(u, v).values(), key=lambda d: d.get("travel_time", float("inf")))
    geom = data.get("geometry")
    if geom is not None:
        coords = list(geom.coords)
    else:
        coords = [(G.nodes[u]["x"], G.nodes[u]["y"]), (G.nodes[v]["x"], G.nodes[v]["y"])]
    return coords, float(data.get("length", 0.0)), float(data.get("travel_time", 0.0))


def route_between(G: nx.MultiDiGraph, orig: int, dest: int, slowdown: float = 1.0) -> dict | None:
    """Fastest route orig -> dest, or None if the roads don't connect them."""
    try:
        path = nx.shortest_path(G, orig, dest, weight="travel_time")
    except (nx.NetworkXNoPath, nx.NodeNotFound):
        return None

    coords: list[tuple[float, float]] = []
    length_m = 0.0
    seconds = 0.0
    for u, v in zip(path[:-1], path[1:]):
        seg, seg_len, seg_sec = edge_geometry(G, u, v)
        # Skip each segment's first point after the first: it repeats the previous end.
        coords.extend(seg if not coords else seg[1:])
        length_m += seg_len
        seconds += seg_sec

    if not coords:  # origin and destination snapped to the same intersection
        pt = (G.nodes[orig]["x"], G.nodes[orig]["y"])
        coords = [pt, pt]

    return {
        # GeoJSON order is [longitude, latitude]. Leaflet markers use [lat, lon]. Don't mix them up.
        "geometry": {"type": "LineString", "coordinates": [list(c) for c in coords]},
        "distance_m": round(length_m, 1),
        "minutes": round(seconds * slowdown / 60.0, 1),
    }


def best_facility(G: nx.MultiDiGraph, origin_node: int, candidates: list[dict], slowdown: float = 1.0):
    """
    candidates: dicts that each have a "node" key (graph node of the facility).
    Returns (candidate, route) for the fastest-to-reach one, or (None, None).
    This is the 'PostGIS shortlists, NetworkX picks the winner' step: a hospital
    close as the crow flies may be far by road (river, one-way streets).
    """
    best, best_time = None, float("inf")
    for cand in candidates:
        try:
            t = nx.shortest_path_length(G, origin_node, cand["node"], weight="travel_time")
        except (nx.NetworkXNoPath, nx.NodeNotFound):
            continue
        if t < best_time:
            best, best_time = cand, t
    if best is None:
        return None, None
    return best, route_between(G, origin_node, best["node"], slowdown)

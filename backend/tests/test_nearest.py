"""
test_nearest.py - tests routing on a tiny hand-made graph (no database, no internet).

RUN (from backend/):  pytest

Graph:   1 ---60s--- 2 ---60s--- 3
         |                       |
         +--------300s-----------+
Fastest 1->3 is via 2 (120 s), not the direct 300 s road.
"""
import networkx as nx

from app.services import routing


def make_graph() -> nx.MultiDiGraph:
    G = nx.MultiDiGraph()
    for n, (x, y) in {1: (121.00, 14.00), 2: (121.01, 14.00), 3: (121.02, 14.00)}.items():
        G.add_node(n, x=x, y=y)
    for u, v, t in [(1, 2, 60), (2, 1, 60), (2, 3, 60), (3, 2, 60), (1, 3, 300), (3, 1, 300)]:
        G.add_edge(u, v, length=t * 10.0, travel_time=float(t))
    return G


def test_picks_fastest_path():
    r = routing.route_between(make_graph(), 1, 3)
    assert r["minutes"] == 2.0                      # 120 s via node 2
    assert r["geometry"]["coordinates"][0] == [121.00, 14.00]   # GeoJSON order is [lon, lat]
    assert r["geometry"]["coordinates"][-1] == [121.02, 14.00]


def test_slowdown_scales_minutes_not_distance():
    base = routing.route_between(make_graph(), 1, 3)
    slow = routing.route_between(make_graph(), 1, 3, slowdown=1.5)
    assert slow["minutes"] == 3.0
    assert slow["distance_m"] == base["distance_m"]


def test_no_route_returns_none():
    G = make_graph()
    G.add_node(99, x=121.5, y=14.5)                 # isolated island
    assert routing.route_between(G, 1, 99) is None


def test_best_facility_prefers_reachable_by_road():
    G = make_graph()
    G.add_node(99, x=121.0, y=14.001)               # looks close, but no roads lead to it
    cands = [{"id": 1, "node": 99}, {"id": 2, "node": 3}]
    best, route = routing.best_facility(G, 1, cands)
    assert best["id"] == 2 and route["minutes"] == 2.0

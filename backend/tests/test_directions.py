"""
test_directions.py - tests GET /route and GET /geocode without a database or the internet.
The road graph is a tiny fake one placed in the graph cache; Nominatim is replaced by a stub.
RUN (from backend/):  pytest
"""
import networkx as nx
import pytest
from fastapi.testclient import TestClient

import app.services.geocode as geocode
import app.services.graph as graph_svc
from app.main import app

client = TestClient(app)   # no `with`: skips startup, so no graph file or DB is needed


@pytest.fixture(autouse=True)
def fake_graph():
    G = nx.MultiDiGraph(crs="EPSG:4326")
    for i in range(3):
        for j in range(3):
            G.add_node(i * 3 + j, x=121.09 + j * 0.005, y=14.64 + i * 0.005)
    for a in range(9):
        for b in ([a + 1] if a % 3 < 2 else []) + ([a + 3] if a < 6 else []):
            for u, v in ((a, b), (b, a)):
                G.add_edge(u, v, length=540.0, travel_time=60.0)
    graph_svc._graphs[("marikina", "drive")] = G
    yield
    graph_svc._graphs.clear()


def test_route_between_two_places():
    r = client.get("/route", params={"from_lat": 14.64, "from_lon": 121.09, "to_lat": 14.65, "to_lon": 121.10})
    assert r.status_code == 200
    body = r.json()
    assert body["minutes"] == 4.0 and body["distance_m"] == 2160.0
    assert body["route"]["type"] == "LineString"


def test_route_rejects_points_outside_the_loaded_city():
    r = client.get("/route", params={"from_lat": 14.64, "from_lon": 121.09, "to_lat": 14.30, "to_lon": 120.80})
    assert r.status_code == 422
    assert "outside the road network" in r.json()["detail"]


def test_geocode_returns_labels_and_coordinates(monkeypatch):
    class Resp:
        def raise_for_status(self): pass
        def json(self): return [{"display_name": "Marikina Sports Center", "lat": "14.652", "lon": "121.101"}]

    monkeypatch.setattr(geocode.requests, "get", lambda *a, **k: Resp())
    monkeypatch.setattr(geocode, "_throttle", lambda: None)
    geocode._search.cache_clear()
    r = client.get("/geocode", params={"q": "Marikina Sports Center"})
    assert r.status_code == 200
    assert r.json() == [{"label": "Marikina Sports Center", "lat": 14.652, "lon": 121.101}]


def test_geocode_failure_is_a_clear_502(monkeypatch):
    def boom(*a, **k):
        raise geocode.requests.ConnectionError("no internet")

    monkeypatch.setattr(geocode.requests, "get", boom)
    monkeypatch.setattr(geocode, "_throttle", lambda: None)
    geocode._search.cache_clear()
    r = client.get("/geocode", params={"q": "anything here"})
    assert r.status_code == 502

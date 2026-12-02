"""
directions.py - GET /geocode and GET /route : what the "Directions" button uses.

/geocode : text -> candidate places (Nominatim, throttled + cached in services/geocode.py)
/route   : fastest route between ANY two points on the road graph (services/routing.py)

DIFFERENT FROM /nearest: /nearest chooses the destination for you ("nearest hospital");
/route goes exactly where the user says. Both use the same graph and routing code.

USED BY frontend DirectionsPanel.jsx.
"""
import osmnx as ox
from fastapi import APIRouter, HTTPException, Query

from app.config import get_area, settings
from app.schemas import GeocodeHit, LatLon, RouteResult
from app.services import graph as graph_svc
from app.services import routing
from app.services.geocode import GeocodeError, search_places

router = APIRouter(tags=["directions"])

# The loaded graph only covers one city. If a point snaps to a road farther than this,
# it is outside the covered area and the "route" would be nonsense, so we say so instead.
MAX_SNAP_M = 500

NOTE = ("Travel time is an estimate from OSM speed data without live traffic. "
        "Real conditions after an earthquake will be slower. Follow official LGU/PHIVOLCS advisories.")


@router.get("/geocode", response_model=list[GeocodeHit])
def geocode(q: str = Query(..., min_length=3, max_length=120), area: str = Query(default=None)):
    area = area or settings.default_area
    get_area(area)
    try:
        return search_places(q, area)
    except GeocodeError as e:
        raise HTTPException(502, f"Place search is unavailable right now ({e}). Try again in a moment.")


@router.get("/route", response_model=RouteResult)
def route(
    from_lat: float = Query(..., ge=-90, le=90),
    from_lon: float = Query(..., ge=-180, le=180),
    to_lat: float = Query(..., ge=-90, le=90),
    to_lon: float = Query(..., ge=-180, le=180),
    mode: str = Query(default="drive", pattern="^(drive|walk)$"),
    area: str = Query(default=None),
):
    area = area or settings.default_area
    get_area(area)
    try:
        G = graph_svc.get_graph(area, mode)
    except graph_svc.GraphNotFound as e:
        raise HTTPException(503, str(e))

    ends = {}
    for label, lat, lon in (("start", from_lat, from_lon), ("destination", to_lat, to_lon)):
        node = graph_svc.snap_to_node(G, lat, lon)
        n_lat, n_lon = graph_svc.node_latlon(G, node)
        if ox.distance.great_circle(lat, lon, n_lat, n_lon) > MAX_SNAP_M:
            raise HTTPException(
                422, f"The {label} is outside the road network loaded for {area}. "
                     f"Pick a place inside the city, or add more areas to config/areas.yaml.")
        ends[label] = node

    result = routing.route_between(G, ends["start"], ends["destination"], settings.slowdown_factor)
    if result is None:
        raise HTTPException(404, "No road route connects those two places.")

    return RouteResult(
        origin=LatLon(lat=from_lat, lon=from_lon), destination=LatLon(lat=to_lat, lon=to_lon),
        distance_m=result["distance_m"], minutes=result["minutes"], mode=mode,
        slowdown_factor=settings.slowdown_factor, route=result["geometry"], note=NOTE,
    )

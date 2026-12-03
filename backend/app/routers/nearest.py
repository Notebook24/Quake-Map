"""
nearest.py - GET /nearest : the project's core feature.

"From where I clicked, which facility is fastest to reach by road, what is the
route, how far and how many minutes?"

FLOW (one request, start to finish)
    1. PostGIS  : the k closest facilities as the crow flies   (services/facilities.py)
    2. graph.py : snap the click and those facilities to road intersections
                  (rejecting any that are too far from a road, see MAX_SNAP_M)
    3. routing.py: route to each, keep the fastest              (NetworkX)
    4. Return the route as GeoJSON + distance + minutes

WHY THE SNAP CHECK
    The road graph only covers one city. A click far outside it still "snaps" to the
    nearest intersection, which may sit right next to a hospital, so the API used to report
    a short road distance (e.g. 0.8 km) for a click that was really 3.4 km away.
    Now a click more than MAX_SNAP_M from any road gets a clear 422 error, like /route does.

USED BY frontend hooks/useNearest.js -> RoutePanel.jsx + the route line on the map.
"""
import osmnx as ox
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.config import get_area, settings
from app.db import get_db
from app.schemas import FacilityOut, LatLon, NearestResult
from app.services import graph as graph_svc
from app.services import routing
from app.services.facilities import nearest_candidates

router = APIRouter(tags=["routing"])

# Same limit as /route (routers/directions.py). Farther than this from a road = outside the network.
MAX_SNAP_M = 500

NOTE = ("Travel time is an estimate from OSM speed data without live traffic. "
        "Real conditions after an earthquake will be slower. Follow official LGU/PHIVOLCS advisories.")


def _snap_gap_m(G, lat: float, lon: float, node: int) -> float:
    """Straight-line metres between a point and the road intersection it snapped to."""
    n_lat, n_lon = graph_svc.node_latlon(G, node)
    return ox.distance.great_circle(lat, lon, n_lat, n_lon)


@router.get("/nearest", response_model=NearestResult)
def nearest(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    type: str = Query(default="hospital"),
    mode: str = Query(default="drive", pattern="^(drive|walk)$"),
    area: str = Query(default=None),
    k: int = Query(default=3, ge=1, le=10, description="how many straight-line candidates to route to"),
    db: Session = Depends(get_db),
):
    area = area or settings.default_area
    get_area(area)

    # 1. Shortlist in PostGIS
    cands = nearest_candidates(db, area, type, lat, lon, k)
    if not cands:
        raise HTTPException(404, f"No '{type}' facilities loaded for {area}. Run the ingestion scripts.")

    # 2. Snap everything to the road graph
    try:
        G = graph_svc.get_graph(area, mode)
    except graph_svc.GraphNotFound as e:
        raise HTTPException(503, str(e))

    origin_node = graph_svc.snap_to_node(G, lat, lon)
    if _snap_gap_m(G, lat, lon, origin_node) > MAX_SNAP_M:
        raise HTTPException(
            422, f"That spot is outside the road network loaded for {area}. "
                 f"Click a place inside the city, or add more areas to config/areas.yaml.")

    reachable = []
    for c, node in zip(cands, graph_svc.snap_many(G, [(c["lat"], c["lon"]) for c in cands])):
        # A facility far from any loaded road can't be routed to honestly, so skip it.
        if _snap_gap_m(G, c["lat"], c["lon"], node) <= MAX_SNAP_M:
            c["node"] = node
            reachable.append(c)
    if not reachable:
        raise HTTPException(404, f"The nearest '{type}' facilities are outside the road network loaded for {area}.")

    # 3. Route to each, keep the fastest
    best, route = routing.best_facility(G, origin_node, reachable, settings.slowdown_factor)
    if best is None or route is None:
        raise HTTPException(404, "No road route found between that spot and any facility.")

    return NearestResult(
        origin=LatLon(lat=lat, lon=lon),
        facility=FacilityOut(id=best["id"], name=best["name"], type=best["type"],
                             lat=best["lat"], lon=best["lon"]),
        straight_line_m=round(best["straight_m"], 1),
        distance_m=route["distance_m"],
        minutes=route["minutes"],
        mode=mode,
        slowdown_factor=settings.slowdown_factor,
        route=route["geometry"],
        note=NOTE,
    )
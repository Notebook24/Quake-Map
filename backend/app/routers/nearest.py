"""
nearest.py - GET /nearest : the project's core feature.

"From where I clicked, which facility is fastest to reach by road, what is the
route, how far and how many minutes?"

FLOW (one request, start to finish)
    1. PostGIS  : the k closest facilities as the crow flies   (services/facilities.py)
    2. graph.py : snap the click and those facilities to road intersections
    3. routing.py: route to each, keep the fastest              (NetworkX)
    4. Return the route as GeoJSON + distance + minutes

USED BY frontend hooks/useNearest.js -> RoutePanel.jsx + the route line on the map.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.config import get_area, settings
from app.db import get_db
from app.schemas import FacilityOut, LatLon, NearestResult
from app.services import graph as graph_svc
from app.services import routing
from app.services.facilities import nearest_candidates

router = APIRouter(tags=["routing"])

NOTE = ("Travel time is an estimate from OSM speed data without live traffic. "
        "Real conditions after an earthquake will be slower. Follow official LGU/PHIVOLCS advisories.")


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
    for c, node in zip(cands, graph_svc.snap_many(G, [(c["lat"], c["lon"]) for c in cands])):
        c["node"] = node

    # 3. Route to each, keep the fastest
    best, route = routing.best_facility(G, origin_node, cands, settings.slowdown_factor)
    if best is None or route is None:
        raise HTTPException(404, "No road route found. The point may be outside the road network.")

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

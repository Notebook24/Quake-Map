"""
resilience.py - GET /resilience/critical and POST /resilience/block

/resilience/critical : the pre-ranked most critical roads/bridges. Just READS the
                       critical_segments table written by scripts/precompute.py.
/resilience/block    : LIVE what-if. The user clicks roads to close; we snap them to
                       road segments, remove them and report who loses access to the
                       chosen facility type (services/resilience.py).
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_area, settings
from app.db import get_db
from app.geo_utils import feature, feature_collection
from app.models import CriticalSegment
from app.schemas import BlockRequest, BlockResult
from app.services import graph as graph_svc
from app.services import resilience as res_svc
from app.services.facilities import nearest_candidates

router = APIRouter(tags=["analysis"])


@router.get("/resilience/critical")
def critical(
    area: str = Query(default=None),
    limit: int = Query(default=50, le=500),
    db: Session = Depends(get_db),
):
    area = area or settings.default_area
    stmt = (select(CriticalSegment.id, CriticalSegment.name, CriticalSegment.kind, CriticalSegment.score,
                   func.ST_AsGeoJSON(CriticalSegment.geom).label("g"))
            .where(CriticalSegment.area == area)
            .order_by(CriticalSegment.score.desc()).limit(limit))
    return feature_collection([
        feature(r.g, {"id": r.id, "name": r.name, "kind": r.kind, "score": r.score})
        for r in db.execute(stmt).all()
    ])


@router.post("/resilience/block", response_model=BlockResult)
def block(req: BlockRequest, db: Session = Depends(get_db)):
    area = req.area or settings.default_area
    get_area(area)
    try:
        G = graph_svc.get_graph(area, req.mode)
    except graph_svc.GraphNotFound as e:
        raise HTTPException(503, str(e))

    blocked = graph_svc.snap_to_edges(G, [(p.lat, p.lon) for p in req.points])

    # Destinations = ALL facilities of that type (k=1000 is "everything" for a city).
    # The point passed is irrelevant here; we just want the full list.
    first = req.points[0]
    facs = nearest_candidates(db, area, req.facility_type, first.lat, first.lon, k=1000)
    if not facs:
        raise HTTPException(404, f"No '{req.facility_type}' facilities loaded for {area}.")
    dest_nodes = list(set(graph_svc.snap_many(G, [(f["lat"], f["lon"]) for f in facs])))

    return res_svc.simulate_block(G, blocked, dest_nodes, settings.slowdown_factor)

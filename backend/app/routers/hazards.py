"""
hazards.py - GET /hazards

Returns fault lines / liquefaction / ground-shaking layers loaded by
scripts/ingest_hazards.py. USED BY frontend HazardLayer.jsx.
(Large polygons: if payloads get heavy, simplify with ST_SimplifyPreserveTopology.)
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.geo_utils import feature, feature_collection
from app.models import HazardZone

router = APIRouter(tags=["hazards"])


@router.get("/hazards")
def hazards(
    hazard_type: str = Query(..., description="fault, liquefaction, ground_shaking"),
    area: str = Query(default=None),
    db: Session = Depends(get_db),
):
    area = area or settings.default_area
    stmt = select(
        HazardZone.id, HazardZone.hazard_type, HazardZone.severity, HazardZone.source,
        func.ST_AsGeoJSON(HazardZone.geom).label("g"),
    ).where(HazardZone.area == area, HazardZone.hazard_type == hazard_type)
    return feature_collection([
        feature(r.g, {"id": r.id, "hazard_type": r.hazard_type, "severity": r.severity, "source": r.source})
        for r in db.execute(stmt).all()
    ])

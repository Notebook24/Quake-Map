"""
coverage.py - GET /coverage

Returns coverage-gap polygons ("no <facility> within <threshold> m"). It only READS the
coverage_gaps table that scripts/precompute.py wrote. No analysis runs here.
USED BY frontend CoverageLayer.jsx.
"""
import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.geo_utils import feature, feature_collection
from app.models import CoverageGap

router = APIRouter(tags=["analysis"])


@router.get("/coverage")
def coverage(
    type: str = Query(default="hospital"),
    threshold_m: int = Query(default=2000),
    area: str = Query(default=None),
    db: Session = Depends(get_db),
):
    area = area or settings.default_area
    stmt = select(CoverageGap.id, func.ST_AsGeoJSON(CoverageGap.geom).label("g")).where(
        CoverageGap.area == area,
        CoverageGap.facility_type == type,
        CoverageGap.threshold_m == threshold_m,
    )
    rows = db.execute(stmt).all()
    return feature_collection([
        feature(json.loads(r.g), {"facility_type": type, "threshold_m": threshold_m}) for r in rows
    ])

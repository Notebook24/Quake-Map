"""
coverage.py - GET /coverage

Returns coverage-gap polygons ("no <facility> within <threshold> m"). It only READS the
coverage_gaps table that scripts/precompute.py wrote. No analysis runs here.
USED BY frontend hooks/useCoverage.js -> CoverageLayer.jsx and the status line in CoverageControl.jsx.

The reply is a GeoJSON FeatureCollection plus one extra key, `computed`:
    computed = false -> precompute.py has not been run for this area/type/distance yet
    computed = true, features = []  -> it WAS run and there are no gaps (everything is covered)
Without that flag, "not calculated" and "no gaps" would look identical (an empty map layer).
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
    stmt = select(
        CoverageGap.id,
        func.ST_AsGeoJSON(CoverageGap.geom).label("g"),
        func.ST_IsEmpty(CoverageGap.geom).label("empty"),
    ).where(
        CoverageGap.area == area,
        CoverageGap.facility_type == type,
        CoverageGap.threshold_m == threshold_m,
    )
    rows = db.execute(stmt).all()
    out = feature_collection([
        feature(json.loads(r.g), {"facility_type": type, "threshold_m": threshold_m})
        for r in rows if not r.empty
    ])
    out["computed"] = len(rows) > 0
    return out
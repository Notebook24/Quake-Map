"""
facilities.py - GET /facilities and GET /facilities/at-risk

/facilities     : all points of one type as GeoJSON (the map's marker layers).
/facilities/at-risk : facilities sitting inside/near a hazard zone. It only READS the
                  facility_risk table that scripts/precompute.py filled in.
USED BY frontend hooks/useFacilities.js (one request per switched-on layer).
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_area, settings
from app.db import get_db
from app.geo_utils import feature, feature_collection
from app.services.facilities import list_facilities

router = APIRouter(tags=["facilities"])


@router.get("/facilities")
def facilities(
    type: str = Query(..., description="hospital, school, fire_station, evacuation, ..."),
    area: str = Query(default=None),
    limit: int = Query(default=2000, le=10000),
    db: Session = Depends(get_db),
):
    area = area or settings.default_area
    get_area(area)  # raises a clear error for unknown areas
    feats = [
        feature(r["geojson"], {"id": r["id"], "osm_id": r["osm_id"], "name": r["name"], "type": r["type"],
                               "attributes": r["attributes"] or {}, "risks": r["risks"] or []})
        for r in list_facilities(db, area, type, limit)
    ]
    return feature_collection(feats)


@router.get("/facilities/at-risk")
def facilities_at_risk(
    area: str = Query(default=None),
    hazard_type: str | None = Query(default=None, description="fault, liquefaction, ground_shaking"),
    db: Session = Depends(get_db),
):
    area = area or settings.default_area
    # CAST(... AS TEXT) lets PostgreSQL accept a NULL parameter when no filter is given.
    rows = db.execute(text("""
        SELECT f.id, f.name, f.type, r.hazard_type, r.severity, ST_AsGeoJSON(f.geom) AS geojson
        FROM facility_risk r JOIN facilities f ON f.id = r.facility_id
        WHERE f.area = :area
          AND (CAST(:hazard AS TEXT) IS NULL OR r.hazard_type = CAST(:hazard AS TEXT))
    """), {"area": area, "hazard": hazard_type}).mappings().all()
    return feature_collection([
        feature(r["geojson"], {"id": r["id"], "name": r["name"], "type": r["type"],
                               "hazard_type": r["hazard_type"], "severity": r["severity"]})
        for r in rows
    ])

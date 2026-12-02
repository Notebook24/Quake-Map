"""
facilities.py - shared SQL for reading facilities (NOT in the original tree; added
so /facilities and /nearest don't duplicate the same query).

WHAT IT DOES
    Treats the pseudo-type "evacuation" as a UNION of
        * OSM shelters + assembly points (table facilities)
        * your LGU/MDRRMO list           (table evacuation_centers)
    so the map shows both as one layer. Every other type is a plain filter.
    list_facilities() also returns what the hover/click place card needs:
        attributes : address/photo/phone tags from OSM (or barangay/capacity for local centers)
        risks      : hazard zones the facility sits in (filled by scripts/precompute.py)

USED BY
    routers/facilities.py, routers/nearest.py, routers/resilience.py
"""
from sqlalchemy import text
from sqlalchemy.orm import Session

OSM_EVACUATION_TYPES = ["shelter", "assembly_point"]

# `src` remembers which table a row came from (risks only exist for OSM facilities).
_POINTS_SQL = """
    WITH pts AS (
        SELECT id, osm_id, name, type, geom, attributes, 'osm' AS src FROM facilities
        WHERE area = :area AND type = ANY(:types)
        UNION ALL
        SELECT id, NULL::text, name, 'evacuation', geom,
               jsonb_build_object('barangay', barangay, 'capacity', capacity,
                                  'verified', verified, 'source', source),
               'local'
        FROM evacuation_centers
        WHERE area = :area AND :inc_evac
    )
"""


def _params(area: str, ftype: str) -> dict:
    is_evac = ftype == "evacuation"
    return {"area": area, "types": OSM_EVACUATION_TYPES if is_evac else [ftype], "inc_evac": is_evac}


def list_facilities(db: Session, area: str, ftype: str, limit: int = 2000) -> list[dict]:
    """All points of one type, with GeoJSON geometry and place-card details."""
    sql = _POINTS_SQL + """
        SELECT p.id, p.osm_id, p.name, p.type, p.attributes, ST_AsGeoJSON(p.geom) AS geojson,
               (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                           'hazard_type', r.hazard_type, 'severity', r.severity)), '[]'::jsonb)
                FROM facility_risk r
                WHERE p.src = 'osm' AND r.facility_id = p.id) AS risks
        FROM pts p
        LIMIT :limit
    """
    rows = db.execute(text(sql), {**_params(area, ftype), "limit": limit}).mappings().all()
    return [dict(r) for r in rows]


def nearest_candidates(db: Session, area: str, ftype: str, lat: float, lon: float, k: int) -> list[dict]:
    """
    The k closest points AS THE CROW FLIES (cheap, done in PostGIS).
    nearest.py then checks which one is closest BY ROAD.
    `geom <-> point` sorts by distance; ::geography makes ST_Distance return metres.
    """
    sql = _POINTS_SQL + """
        SELECT id, name, type, ST_Y(geom) AS lat, ST_X(geom) AS lon,
               ST_Distance(geom::geography,
                           ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography) AS straight_m
        FROM pts
        ORDER BY geom <-> ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)
        LIMIT :k
    """
    rows = db.execute(text(sql), {**_params(area, ftype), "lat": lat, "lon": lon, "k": k}).mappings().all()
    return [dict(r) for r in rows]

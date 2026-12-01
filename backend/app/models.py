"""
models.py - database tables written as Python classes (how data is STORED).

WHAT IT DOES
    Each class mirrors one table in sql/001_schema.sql. SQLAlchemy +
    GeoAlchemy2 use them so routers can query without hand-writing every SQL.

USED BY
    - routers/hazards.py, coverage.py, resilience.py : ORM queries
    - routers/facilities.py, nearest.py use raw SQL instead, because
      PostGIS tricks (UNION, `<->` nearest-neighbour) are clearer in SQL.

IMPORTANT
    These classes do NOT create the tables. sql/001_schema.sql does
    (run `python -m scripts.init_db`). Keep the two in sync when you change one.
    schemas.py is different: it describes what the API SENDS, not what is stored.
"""
from geoalchemy2 import Geometry
from sqlalchemy import BigInteger, Boolean, Column, Float, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB

from app.db import Base

# 4326 = plain GPS latitude/longitude (WGS84). spatial_index=False because
# 002_indexes.sql already creates the GiST indexes.
def _geom(kind: str):
    return Column("geom", Geometry(kind, srid=4326, spatial_index=False), nullable=False)


class Facility(Base):
    """Hospitals, schools, fire stations, fuel stations... (from OSM)."""
    __tablename__ = "facilities"
    id = Column(Integer, primary_key=True)
    osm_id = Column(String)                  # e.g. "node/123456"
    area = Column(String, nullable=False)    # 'marikina', 'pasig', ...
    name = Column(String)
    type = Column(String, nullable=False)    # 'hospital', 'school', 'shelter', ...
    subtype = Column(String)
    source = Column(String, default="osm")
    attributes = Column(JSONB, default=dict)
    geom = _geom("POINT")


class EvacuationCenter(Base):
    """Official/local evacuation centers (from your LGU/MDRRMO CSV)."""
    __tablename__ = "evacuation_centers"
    id = Column(Integer, primary_key=True)
    area = Column(String, nullable=False)
    name = Column(String, nullable=False)
    barangay = Column(String)
    capacity = Column(Integer)
    source = Column(String, default="local")
    verified = Column(Boolean, default=False)
    geom = _geom("POINT")


class Barangay(Base):
    __tablename__ = "barangays"
    id = Column(Integer, primary_key=True)
    area = Column(String, nullable=False)
    name = Column(String)
    population = Column(Integer)
    geom = _geom("MULTIPOLYGON")


class HazardZone(Base):
    """Fault traces (lines) and liquefaction / ground-shaking zones (polygons)."""
    __tablename__ = "hazard_zones"
    id = Column(Integer, primary_key=True)
    area = Column(String, nullable=False)
    hazard_type = Column(String, nullable=False)  # 'fault', 'liquefaction', 'ground_shaking'
    severity = Column(String)                      # 'high' / 'moderate' / 'low' / None
    source = Column(String)
    geom = _geom("GEOMETRY")                       # any geometry type


# ---- Tables below are WRITTEN BY scripts/precompute.py, READ BY the API ----

class CoverageGap(Base):
    __tablename__ = "coverage_gaps"
    id = Column(Integer, primary_key=True)
    area = Column(String, nullable=False)
    facility_type = Column(String, nullable=False)
    threshold_m = Column(Integer, nullable=False)
    geom = _geom("GEOMETRY")


class CriticalSegment(Base):
    __tablename__ = "critical_segments"
    id = Column(Integer, primary_key=True)
    area = Column(String, nullable=False)
    osm_u = Column(BigInteger)
    osm_v = Column(BigInteger)
    name = Column(String)
    kind = Column(String)       # 'bridge' or 'road'
    score = Column(Float)       # betweenness: higher = more routes depend on it
    geom = _geom("LINESTRING")


class FacilityRisk(Base):
    __tablename__ = "facility_risk"
    id = Column(Integer, primary_key=True)
    facility_id = Column(Integer, ForeignKey("facilities.id", ondelete="CASCADE"))
    hazard_type = Column(String)
    severity = Column(String)

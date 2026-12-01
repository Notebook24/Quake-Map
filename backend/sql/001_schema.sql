-- 001_schema.sql : creates every table. Run with:  python -m scripts.init_db
-- Mirrors app/models.py (keep them in sync).
-- SRID 4326 = plain GPS latitude/longitude. Every table has an `area` column
-- ('marikina', 'pasig', ...) so several cities can share one database.

CREATE EXTENSION IF NOT EXISTS postgis;

-- Filled by scripts/ingest_osm.py  | read by /facilities, /nearest
CREATE TABLE IF NOT EXISTS facilities (
    id          SERIAL PRIMARY KEY,
    osm_id      TEXT,
    area        TEXT NOT NULL,
    name        TEXT,
    type        TEXT NOT NULL,          -- hospital, school, fire_station, shelter, ...
    subtype     TEXT,
    source      TEXT DEFAULT 'osm',
    attributes  JSONB DEFAULT '{}'::jsonb,
    geom        GEOMETRY(Point, 4326) NOT NULL
);

-- Filled by scripts/ingest_local.py (LGU / MDRRMO list)
CREATE TABLE IF NOT EXISTS evacuation_centers (
    id        SERIAL PRIMARY KEY,
    area      TEXT NOT NULL,
    name      TEXT NOT NULL,
    barangay  TEXT,
    capacity  INTEGER,
    source    TEXT DEFAULT 'local',
    verified  BOOLEAN DEFAULT FALSE,
    geom      GEOMETRY(Point, 4326) NOT NULL
);

-- Filled by scripts/ingest_osm.py --what barangays (verify against PSA boundaries)
CREATE TABLE IF NOT EXISTS barangays (
    id          SERIAL PRIMARY KEY,
    area        TEXT NOT NULL,
    name        TEXT,
    population  INTEGER,
    geom        GEOMETRY(MultiPolygon, 4326) NOT NULL
);

-- Filled by scripts/ingest_hazards.py (PHIVOLCS / GeoRisk PH files)
CREATE TABLE IF NOT EXISTS hazard_zones (
    id           SERIAL PRIMARY KEY,
    area         TEXT NOT NULL,
    hazard_type  TEXT NOT NULL,         -- fault, liquefaction, ground_shaking
    severity     TEXT,                  -- high / moderate / low
    source       TEXT,
    geom         GEOMETRY(Geometry, 4326) NOT NULL   -- lines (faults) or polygons (zones)
);

-- ===== Written by scripts/precompute.py, only READ by the API =====

CREATE TABLE IF NOT EXISTS coverage_gaps (
    id             SERIAL PRIMARY KEY,
    area           TEXT NOT NULL,
    facility_type  TEXT NOT NULL,
    threshold_m    INTEGER NOT NULL,
    geom           GEOMETRY(Geometry, 4326) NOT NULL
);

CREATE TABLE IF NOT EXISTS critical_segments (
    id     SERIAL PRIMARY KEY,
    area   TEXT NOT NULL,
    osm_u  BIGINT,
    osm_v  BIGINT,
    name   TEXT,
    kind   TEXT,                        -- 'bridge' or 'road'
    score  DOUBLE PRECISION,
    geom   GEOMETRY(LineString, 4326) NOT NULL
);

CREATE TABLE IF NOT EXISTS facility_risk (
    id           SERIAL PRIMARY KEY,
    facility_id  INTEGER REFERENCES facilities(id) ON DELETE CASCADE,
    hazard_type  TEXT,
    severity     TEXT
);

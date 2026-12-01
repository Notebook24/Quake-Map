-- 002_indexes.sql : makes spatial and filter queries fast.
-- GiST = spatial index (needed for ST_DWithin and the nearest-neighbour `<->` operator).

CREATE INDEX IF NOT EXISTS idx_facilities_geom      ON facilities USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_evac_geom            ON evacuation_centers USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_barangays_geom       ON barangays USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_hazard_geom          ON hazard_zones USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_gaps_geom            ON coverage_gaps USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_critical_geom        ON critical_segments USING GIST (geom);

CREATE INDEX IF NOT EXISTS idx_facilities_area_type ON facilities (area, type);
CREATE INDEX IF NOT EXISTS idx_evac_area            ON evacuation_centers (area);
CREATE INDEX IF NOT EXISTS idx_hazard_area_type     ON hazard_zones (area, hazard_type);
CREATE INDEX IF NOT EXISTS idx_gaps_lookup          ON coverage_gaps (area, facility_type, threshold_m);
CREATE INDEX IF NOT EXISTS idx_risk_facility        ON facility_risk (facility_id);

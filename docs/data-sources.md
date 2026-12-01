# Data sources

Record where every dataset came from, when you downloaded it, and its license/terms.
OSM data requires the attribution "(c) OpenStreetMap contributors" (ODbL).

| Data | Source | Loaded by | Downloaded on | License / terms |
|---|---|---|---|---|
| Facilities, roads, barangay outlines | OpenStreetMap via OSMnx / Overpass | `ingest_osm.py`, `build_graph.py` | | ODbL |
| Active faults, liquefaction, ground shaking | PHIVOLCS, GeoRisk PH | `ingest_hazards.py` | | check source terms |
| Population | WorldPop, PSA | (to add) | | check source terms |
| Evacuation centers | Marikina CDRRMO / LGU / DSWD list | `ingest_local.py` | | ask the office |
| Live earthquakes (optional) | USGS Earthquake API, PHIVOLCS | (to add) | | |

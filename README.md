# Quake Map

A web app that maps critical infrastructure (hospitals, schools, fire stations, evacuation centers, utilities)
around an area, finds the **nearest facility by road with travel time**, shows **coverage gaps**, overlays
**earthquake hazard layers**, and tests **what breaks if a road or bridge fails**.

Pilot area: **Marikina City, Metro Manila**. Designed to grow to other NCR cities (see `config/areas.yaml`).

```
React + Leaflet (Vercel) --HTTP/JSON--> FastAPI (Render) --SQL--> PostgreSQL + PostGIS (Supabase/Neon)
                                          |-- road graph in memory (OSMnx + NetworkX)
Ingestion scripts (OSM, PHIVOLCS, local CSV) --> PostGIS <-- precompute.py (heavy analysis)
```

## Folder map

| Folder | What lives there |
|---|---|
| `config/areas.yaml` | Study areas. The only place city names appear |
| `backend/app/` | The API: `routers/` (endpoints), `services/` (calculations), `models.py`, `schemas.py` |
| `backend/scripts/` | One-off jobs that fill the database and build the road graph |
| `backend/sql/` | Table definitions and indexes |
| `frontend/` | React + Vite map UI |
| `data/` | Downloads, cleaned files, your CSVs, the saved road graph |
| `notebooks/` | Experiments (not deployed) |

## First run (local)

Requires Python 3.11+, Node 18+, Docker.

```bash
# 1. Database
docker compose up -d db

# 2. Backend setup (run from backend/)
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt   # if installs fail on Windows, use conda-forge (see below)
cp .env.example .env              # Windows: copy .env.example .env

# 3. Create tables, load Marikina, build the road graph
python -m scripts.init_db
python -m scripts.ingest_osm --area marikina --what all
python -m scripts.build_graph --area marikina --mode drive

# 4. Run the API, then open http://localhost:8000/docs
uvicorn app.main:app --reload

# 5. Frontend (new terminal, from frontend/)
cd ../frontend
npm install
cp .env.example .env
npm run dev                       # http://localhost:5173
```

Click the map: you should get the nearest hospital, a route line, and minutes.

**If pip fails on Windows**, use conda instead:
`conda create -n quake -c conda-forge python=3.11 osmnx geopandas fastapi uvicorn sqlalchemy geoalchemy2 psycopg2 pydantic-settings pyyaml scikit-learn pytest`

## Adding the other layers (in this order)

```bash
# Evacuation centers: fill data/local/evacuation_centers_marikina.csv, then
python -m scripts.ingest_local --area marikina --file ../data/local/evacuation_centers_marikina.csv

# Hazards: download from PHIVOLCS / GeoRisk PH into data/raw/, then (see script docstring)
python -m scripts.ingest_hazards --area marikina --file ../data/raw/<file> --hazard-type liquefaction \
    --severity-column <column> --source "<source>"

# Heavy analysis: coverage gaps, critical roads/bridges, facilities in hazard zones
python -m scripts.precompute --area marikina --only all
```

Run the tests (no database needed): `cd backend && pytest`

## Deploy

1. **Database**: create a PostGIS-enabled Postgres (Supabase / Neon / Railway), copy its connection string
   (change the prefix to `postgresql+psycopg2://`), and run the scripts above with `DATABASE_URL` pointing at it.
2. **Backend (Render/Railway/Fly.io)**: Docker build with context = repo root and Dockerfile `backend/Dockerfile`.
   Set env vars `DATABASE_URL`, `ALLOWED_ORIGINS` (your Vercel URL). Commit `data/graphs/*.graphml` first.
3. **Frontend (Vercel)**: root directory `frontend/`, env var `VITE_API_URL` = your backend URL.

Free backend tiers sleep when idle, so the first request can take 30-60 s.

## Extra files not in the original tree

`backend/scripts/init_db.py`, `backend/app/geo_utils.py`, `backend/app/services/facilities.py` (shared helpers)
and the empty `__init__.py` files that let Python treat folders as packages.

## Limits (be honest about these in your write-up)

- Travel times are OSM-based free-flow estimates. No live traffic.
- OSM is incomplete for small roads and evacuation centers; supplement with LGU data.
- Hazard layers are only as good as their source files. This is not an official hazard assessment.

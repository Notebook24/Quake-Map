"""
clip_extract.py - cut one city out of a big Geofabrik file (PHASE 8+, you don't need it for Marikina).

WHEN: OSMnx/Overpass is fine for one city. For several cities or all of NCR, download
https://download.geofabrik.de/asia/philippines.html -> philippines-latest.osm.pbf into
data/raw/, then use this to produce a small per-city file.

RUN (needs the `osmium` command-line tool: `apt install osmium-tool` or `conda install osmium-tool`):
    python -m scripts.clip_extract --area marikina

OUTPUT: data/raw/<area>.osm.pbf. Load it with osm2pgsql / pyrosm, or point a routing
engine (OSRM/Valhalla) at it.
"""
import argparse
import json
import subprocess
from pathlib import Path

from app.config import PROJECT_ROOT
from app.geo_utils import get_boundary


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True)
    ap.add_argument("--source", default=str(PROJECT_ROOT / "data/raw/philippines-latest.osm.pbf"))
    a = ap.parse_args()

    boundary = get_boundary(a.area)
    poly = Path(PROJECT_ROOT / f"data/raw/{a.area}.geojson")
    poly.write_text(json.dumps(json.loads(boundary.to_json())))
    out = PROJECT_ROOT / f"data/raw/{a.area}.osm.pbf"

    subprocess.run(["osmium", "extract", "-p", str(poly), a.source, "-o", str(out), "--overwrite"], check=True)
    print(f"Wrote {out}")


if __name__ == "__main__":
    main()

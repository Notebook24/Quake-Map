"""
build_graph.py - turns OSM roads into a routable graph file.

RUN (from backend/):
    python -m scripts.build_graph --area marikina --mode drive
    python -m scripts.build_graph --area marikina --mode walk

WHAT IT DOES
    1. Downloads the road network from OSM (OSMnx).
    2. Gives every road segment a speed and a travel time.
    3. Keeps only the connected core (so no click snaps onto an unreachable island).
    4. Saves data/graphs/<area>_<mode>.graphml.

USED BY
    services/graph.py loads that file when the API starts.
    Re-run it whenever you want fresher road data, then re-run precompute.py.
"""
import argparse

import osmnx as ox

from app.config import get_area, settings
from app.geo_utils import with_retries

WALK_KPH = 4.5          # typical walking speed
FALLBACK_DRIVE_KPH = 30 # for roads with no maxspeed tag and no highway-type average


def build(area: str, mode: str) -> None:
    cfg = get_area(area)
    print(f"Downloading {mode} network for {cfg['name']} ...")
    G = with_retries(ox.graph_from_place, cfg["name"], network_type=mode)

    if mode == "drive":
        G = ox.routing.add_edge_speeds(G, fallback=FALLBACK_DRIVE_KPH)   # km/h
        G = ox.routing.add_edge_travel_times(G)                           # seconds
        # strongly=True: every kept node can reach every other (respects one-way streets).
        G = ox.truncate.largest_component(G, strongly=True)
    else:
        # OSM has no walking-speed data, so set it ourselves: seconds = metres / (m/s).
        for _, _, _, d in G.edges(keys=True, data=True):
            d["speed_kph"] = WALK_KPH
            d["travel_time"] = d["length"] / (WALK_KPH / 3.6)
        G = ox.truncate.largest_component(G, strongly=False)

    settings.graph_dir.mkdir(parents=True, exist_ok=True)
    path = settings.graph_dir / f"{area}_{mode}.graphml"
    ox.save_graphml(G, path)
    print(f"Saved {path}  ({G.number_of_nodes()} nodes, {G.number_of_edges()} edges)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--area", required=True, help="key from config/areas.yaml")
    ap.add_argument("--mode", choices=["drive", "walk", "both"], default="drive")
    args = ap.parse_args()
    for m in (["drive", "walk"] if args.mode == "both" else [args.mode]):
        build(args.area, m)

"""
resilience.py - "what breaks if roads or bridges fail?"

WHAT IT DOES
    critical_segments() ranks road segments by how many shortest routes depend
                        on them (edge betweenness). Bridges are flagged.
    simulate_block()    removes chosen segments and reports which places lose
                        access to the nearest facility, and how much slower the rest get.

USED BY
    - scripts/precompute.py  -> critical_segments() -> table critical_segments
                                (API: GET /resilience/critical just reads it)
    - routers/resilience.py  -> simulate_block() live (POST /resilience/block)

LIMITS (say these out loud in your write-up)
    * Treats every intersection equally; it does not weight by population yet
      (add WorldPop later for "people cut off").
    * Betweenness on a big graph is slow, so we SAMPLE (k) for speed.
"""
import networkx as nx

from app.services.routing import edge_geometry


def _simple_undirected(G: nx.MultiDiGraph) -> nx.Graph:
    """Collapse the directed multigraph to a simple graph, keeping the fastest edge per pair."""
    H = nx.Graph()
    for u, v, d in G.edges(data=True):
        tt = float(d.get("travel_time", float("inf")))
        if H.has_edge(u, v) and H[u][v]["travel_time"] <= tt:
            continue
        coords, length, _ = edge_geometry(G, u, v)
        name = d.get("name")
        if isinstance(name, list):
            name = "; ".join(name)
        bridge = d.get("bridge")
        H.add_edge(u, v, travel_time=tt, length=length, coords=coords, name=name,
                   is_bridge=bool(bridge) and bridge != "no")
    return H


def critical_segments(G: nx.MultiDiGraph, top_n: int = 50, sample_k: int = 300) -> list[dict]:
    """Top-N segments whose loss would disrupt the most routes."""
    H = _simple_undirected(G)
    k = min(sample_k, H.number_of_nodes())
    scores = nx.edge_betweenness_centrality(H, k=k, weight="travel_time", normalized=True, seed=42)
    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)[:top_n]

    out = []
    for (u, v), score in ranked:
        d = H[u][v]
        out.append({"u": u, "v": v, "score": float(score), "name": d["name"],
                    "kind": "bridge" if d["is_bridge"] else "road", "coords": d["coords"]})
    return out


def _time_to_nearest(G: nx.MultiDiGraph, destinations: list[int]) -> dict[int, float]:
    """Seconds from every node TO its nearest destination (search runs on the reversed graph)."""
    return nx.multi_source_dijkstra_path_length(G.reverse(copy=False), destinations, weight="travel_time")


def simulate_block(G: nx.MultiDiGraph, blocked: list[tuple[int, int]], destinations: list[int],
                   slowdown: float = 1.0, max_points: int = 500) -> dict:
    """Compare access to `destinations` before vs after removing the `blocked` segments."""
    before = _time_to_nearest(G, destinations)

    H = G.copy()
    removed = 0
    for u, v in blocked:
        for a, b in ((u, v), (v, u)):         # block both directions of the road
            while H.has_edge(a, b):
                H.remove_edge(a, b)
                removed += 1
    after = _time_to_nearest(H, destinations)

    isolated = [n for n in before if n not in after]
    extra = [(after[n] - before[n]) * slowdown / 60.0 for n in before if n in after]
    shown = isolated[:max_points]

    return {
        "blocked_edges": removed,
        "total_nodes": G.number_of_nodes(),
        "isolated_nodes": len(isolated),
        "isolated_share": round(len(isolated) / max(len(before), 1), 4),
        "mean_extra_minutes": round(sum(extra) / len(extra), 2) if extra else 0.0,
        "max_extra_minutes": round(max(extra), 2) if extra else 0.0,
        "isolated_points": {
            "type": "MultiPoint",
            "coordinates": [[G.nodes[n]["x"], G.nodes[n]["y"]] for n in shown],  # [lon, lat]
        },
    }

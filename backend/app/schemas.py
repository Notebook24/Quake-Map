"""
schemas.py - the shape of data the API RECEIVES and SENDS (Pydantic).

WHAT IT DOES
    Validates incoming requests (bad input -> automatic 422 error) and
    describes outgoing responses, which also generates the /docs page.

USED BY
    routers/*.py via `response_model=...` and request-body parameters.

models.py vs schemas.py
    models.py  = how data is stored in the database
    schemas.py = how data is sent over HTTP (hide columns, rename, add fields)
"""
from pydantic import BaseModel, Field


class LatLon(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class AreaInfo(BaseModel):
    key: str
    name: str
    center: list[float]   # [lat, lon]  <- Leaflet order
    zoom: int
    city: str
    province: str


class FacilityOut(BaseModel):
    id: int
    name: str | None = None
    type: str
    lat: float
    lon: float


class NearestResult(BaseModel):
    origin: LatLon
    facility: FacilityOut
    straight_line_m: float
    distance_m: float            # distance along the road network
    minutes: float               # estimated travel time (see note)
    mode: str                    # 'drive' or 'walk'
    slowdown_factor: float
    route: dict                  # GeoJSON LineString geometry: coordinates are [lon, lat]
    note: str


class BlockRequest(BaseModel):
    """Body of POST /resilience/block: 'what if these roads were blocked?'"""
    area: str | None = None
    mode: str = "drive"
    facility_type: str = "hospital"
    points: list[LatLon] = Field(min_length=1, max_length=20)  # clicked spots; snapped to nearest road


class BlockResult(BaseModel):
    blocked_edges: int
    total_nodes: int
    isolated_nodes: int          # could reach a facility before, cannot now
    isolated_share: float        # 0..1
    mean_extra_minutes: float    # extra travel time for nodes that still can reach one
    max_extra_minutes: float
    isolated_points: dict        # GeoJSON MultiPoint (coordinates [lon, lat]), capped for payload size


class RouteResult(BaseModel):
    """Reply of GET /route: a route between any two points (the Directions panel)."""
    origin: LatLon
    destination: LatLon
    distance_m: float
    minutes: float
    mode: str
    slowdown_factor: float
    route: dict                  # GeoJSON LineString geometry: coordinates are [lon, lat]
    note: str


class GeocodeHit(BaseModel):
    """One place-search result from GET /geocode."""
    label: str
    lat: float
    lon: float

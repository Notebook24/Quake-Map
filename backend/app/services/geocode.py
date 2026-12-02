"""
geocode.py - place search ("Marikina Sports Center" -> coordinates) via OSM's Nominatim.

WHAT IT DOES
    Turns the text a user types in the Directions panel into a list of candidate places.

USED BY
    routers/directions.py (GET /geocode). The browser never calls Nominatim directly: the
    API does, so the User-Agent, caching and rate limit are controlled in ONE place.

NOMINATIM USAGE POLICY (https://operations.osmfoundation.org/policies/nominatim/)
    * max 1 request per second  -> _throttle() below
    * identify your app         -> NOMINATIM_USER_AGENT in .env
    * cache results             -> lru_cache below
    * no search-as-you-type     -> the UI searches on Enter / button press only
    For heavy traffic, host your own Nominatim or use a commercial geocoder.
"""
import threading
import time
from functools import lru_cache

import requests

from app.config import get_area, settings

URL = "https://nominatim.openstreetmap.org/search"
_lock = threading.Lock()
_last_call = 0.0


class GeocodeError(Exception):
    """Nominatim unreachable or returned an error."""


def _throttle() -> None:
    """Block until at least 1.1 s have passed since the previous Nominatim call."""
    global _last_call
    with _lock:
        wait = 1.1 - (time.monotonic() - _last_call)
        if wait > 0:
            time.sleep(wait)
        _last_call = time.monotonic()


@lru_cache(maxsize=512)
def _search(query: str, area: str, limit: int) -> tuple[tuple[str, float, float], ...]:
    lat, lon = get_area(area)["center"]
    pad = 0.15  # ~16 km box around the city: ranks nearby matches first (bounded=0 = a hint, not a limit)
    params = {
        "q": query, "format": "jsonv2", "limit": limit, "countrycodes": "ph",
        "viewbox": f"{lon - pad},{lat + pad},{lon + pad},{lat - pad}", "bounded": 0,
    }
    _throttle()
    try:
        res = requests.get(URL, params=params, headers={"User-Agent": settings.nominatim_user_agent}, timeout=10)
        res.raise_for_status()
    except requests.RequestException as e:
        raise GeocodeError(str(e)) from e
    return tuple((h["display_name"], float(h["lat"]), float(h["lon"])) for h in res.json())


def search_places(query: str, area: str, limit: int = 5) -> list[dict]:
    hits = _search(query.strip().lower(), area, limit)
    return [{"label": label, "lat": lat, "lon": lon} for label, lat, lon in hits]

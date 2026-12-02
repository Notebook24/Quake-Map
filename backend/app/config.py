"""
config.py - every setting in one place.

WHAT IT DOES
    Reads environment variables (from backend/.env locally, from the host's
    dashboard when deployed) and loads config/areas.yaml.

USED BY
    Almost every file: `from app.config import settings, get_area`
        - db.py              -> settings.database_url
        - main.py            -> settings.origins (CORS), settings.default_area
        - services/graph.py  -> settings.graph_dir
        - routers/nearest.py -> settings.slowdown_factor
        - scripts/*.py       -> get_area(area) for the place name

WHY
    Nothing is hard-coded, so moving from your laptop to Render, or from
    Marikina to Pasig, is a settings change and not a code change.
"""
from pathlib import Path

import yaml
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/config.py -> parents[0]=app, [1]=backend, [2]=project root (quake-map/)
PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    # Read backend/.env if present; ignore unrelated variables.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str  # required: app refuses to start without it
    allowed_origins: str = "http://localhost:5173"
    default_area: str = "marikina"
    slowdown_factor: float = 1.0
    # Nominatim (place search) REQUIRES an identifying User-Agent. Put your app name + email in .env.
    nominatim_user_agent: str = "quake-map/0.1 (set NOMINATIM_USER_AGENT in backend/.env)"

    areas_file: Path = PROJECT_ROOT / "config" / "areas.yaml"
    graph_dir: Path = PROJECT_ROOT / "data" / "graphs"

    @property
    def origins(self) -> list[str]:
        """ALLOWED_ORIGINS 'a,b' -> ['a', 'b'] for CORSMiddleware."""
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


settings = Settings()


def load_areas() -> dict:
    with open(settings.areas_file, encoding="utf-8") as f:
        return yaml.safe_load(f)


AREAS = load_areas()


def get_area(key: str) -> dict:
    """Return one area's config, or raise a clear error listing valid keys."""
    if key not in AREAS:
        raise ValueError(f"Unknown area '{key}'. Valid areas: {', '.join(AREAS)}")
    return AREAS[key]

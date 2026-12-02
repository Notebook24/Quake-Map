"""
main.py - the FastAPI app: the entry point of the backend.

RUN IT
    cd backend && uvicorn app.main:app --reload
    then open http://localhost:8000/docs  (auto-generated, lets you test every endpoint)

WHAT IT DOES
    1. At startup, loads the default area's road graph into memory (lifespan).
    2. Enables CORS so the Vercel frontend is allowed to call this API.
    3. Registers every router (each router = one group of endpoints).
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.db import engine
from app.routers import areas, coverage, directions, facilities, hazards, nearest, resilience
from app.services.graph import GraphNotFound, preload

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("quake-map")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Runs once when the server boots. A missing graph is NOT fatal: /facilities
    # still works before you've run scripts/build_graph.py. Only routing needs it.
    try:
        preload(settings.default_area)
    except GraphNotFound as e:
        log.warning("%s", e)
    yield


app = FastAPI(title="Quake Map API", version="0.1.0", lifespan=lifespan)

# CORS: browsers block a page on vercel.app from calling a server on render.com
# unless the server says it's allowed. Set ALLOWED_ORIGINS in .env / the host dashboard.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(areas.router)
app.include_router(facilities.router)
app.include_router(nearest.router)
app.include_router(directions.router)
app.include_router(coverage.router)
app.include_router(hazards.router)
app.include_router(resilience.router)


@app.get("/health", tags=["meta"])
def health():
    """Used by Render/Railway health checks and by you: is the API up and is the DB reachable?"""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok"}

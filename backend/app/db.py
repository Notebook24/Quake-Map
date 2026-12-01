"""
db.py - the connection to PostgreSQL/PostGIS.

WHAT IT DOES
    Creates one SQLAlchemy engine (a pool of connections) and hands out
    short-lived sessions.

USED BY
    - routers/*.py : `db: Session = Depends(get_db)` gives each request its own session
    - scripts/*.py : `from app.db import engine` to bulk-load data with GeoPandas
    - models.py    : `Base` is the parent class of every table class
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config import settings

# pool_pre_ping quietly reconnects if a free-tier database dropped an idle connection.
engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False)
Base = declarative_base()


def get_db():
    """FastAPI dependency: open a session for one request, always close it after."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

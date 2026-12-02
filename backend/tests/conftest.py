"""pytest setup: give the app a dummy DATABASE_URL so tests that import the API don't need a real database."""
import os

os.environ.setdefault("DATABASE_URL", "postgresql+psycopg2://x:x@localhost:5432/x")

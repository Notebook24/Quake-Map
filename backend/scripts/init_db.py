"""
init_db.py - creates the tables (NOT in the original tree; a tiny helper).

RUN (from backend/):   python -m scripts.init_db
Runs sql/001_schema.sql then sql/002_indexes.sql, in order. Safe to re-run
(everything uses IF NOT EXISTS). The database must already be running
(docker compose up -d db) and DATABASE_URL set in backend/.env.
"""
from pathlib import Path

from app.db import engine

SQL_DIR = Path(__file__).resolve().parents[1] / "sql"


def main():
    for path in sorted(SQL_DIR.glob("*.sql")):
        print(f"Running {path.name} ...")
        with engine.begin() as conn:
            conn.exec_driver_sql(path.read_text(encoding="utf-8"))
    print("Done.")


if __name__ == "__main__":
    main()

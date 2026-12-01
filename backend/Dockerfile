# Build from the REPO ROOT so config/ and data/graphs/ are available:
#   docker build -f backend/Dockerfile -t quake-map-api .
# On Render: set "Dockerfile Path" = backend/Dockerfile and "Docker Build Context" = repo root.
FROM python:3.11-slim

WORKDIR /app/backend

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .
# config.py resolves these relative to the project root (/app), same as on your laptop.
COPY config/ /app/config/
COPY data/graphs/ /app/data/graphs/

# Render/Railway inject $PORT.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

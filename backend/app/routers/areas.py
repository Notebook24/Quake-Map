"""
areas.py - GET /areas

Lists the study areas from config/areas.yaml.
USED BY the frontend's AreaSelector.jsx to build the dropdown and to know where to
center the map. Adding a city = editing areas.yaml; no code change.
"""
from fastapi import APIRouter

from app.config import AREAS
from app.schemas import AreaInfo

router = APIRouter(tags=["areas"])


@router.get("/areas", response_model=list[AreaInfo])
def list_areas():
    return [AreaInfo(key=k, name=v["name"], center=v["center"], zoom=v["zoom"],
                     city=v.get("city", ""), province=v.get("province", "")) for k, v in AREAS.items()]

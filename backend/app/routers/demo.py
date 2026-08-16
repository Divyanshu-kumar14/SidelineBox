"""Demo-only endpoints for the hackathon demo.

POST /demo/reset — re-seeds the database with the scripted demo story
(Jordan Rivera: healthy trend; Casey Mitchell: green x5 -> red -> yellow -> green)
and returns an empty slate for a fresh run-through.

This destroys ALL data and is intended purely for the demo context.
Do not expose this router in a production deployment.
"""

from fastapi import APIRouter

from seed_data.generate_seed import main as reseed_database

router = APIRouter(prefix="/demo", tags=["demo"])


@router.post("/reset")
def demo_reset():
    """Drop all tables and re-seed the scripted demo story."""
    reseed_database()
    return {"status": "ok", "message": "Demo data reseeded. Reload the app to continue."}

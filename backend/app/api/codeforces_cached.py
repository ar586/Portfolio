from datetime import datetime
from fastapi import APIRouter, HTTPException
from app.codeforces.api_client import CodeforcesClient
from app.database import get_database

router = APIRouter()
client = CodeforcesClient()


@router.get("/stats/{username}")
async def get_cached_codeforces_stats(username: str):
    """Get cached Codeforces stats from MongoDB, falling back to live API if uncached."""
    db = get_database()
    if db is not None:
        stats = await db["codeforces_stats"].find_one({"username": username})
        if stats:
            stats.pop("_id", None)
            return stats

    live_stats = await client.get_aggregated_stats(username)
    if not live_stats or "error" in live_stats:
        raise HTTPException(
            status_code=404,
            detail=live_stats.get("error", "Stats not found. Run sync script first."),
        )

    if db is not None:
        doc = {**live_stats, "updated_at": datetime.now()}
        await db["codeforces_stats"].update_one(
            {"username": username},
            {"$set": doc},
            upsert=True,
        )

    return live_stats


@router.get("/heatmap/{username}")
async def get_cached_codeforces_heatmap(username: str):
    """Get cached Codeforces heatmap from MongoDB, falling back to live API if uncached."""
    db = get_database()
    if db is not None:
        heatmap = await db["codeforces_heatmap"].find_one({"username": username})
        if heatmap:
            heatmap.pop("_id", None)
            return heatmap

    live_heatmap = await client.get_heatmap_data(username)
    if not live_heatmap or "error" in live_heatmap:
        raise HTTPException(
            status_code=404,
            detail=live_heatmap.get("error", "Heatmap not found. Run sync script first."),
        )

    if db is not None:
        await db["codeforces_heatmap"].update_one(
            {"username": username},
            {
                "$set": {
                    "username": username,
                    "data": live_heatmap,
                    "updated_at": datetime.now(),
                }
            },
            upsert=True,
        )

    return {"username": username, "data": live_heatmap}

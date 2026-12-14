from fastapi import APIRouter, HTTPException
from app.codeforces.api_client import CodeforcesClient

router = APIRouter()
client = CodeforcesClient()


@router.get("/stats/{username}")
async def get_codeforces_stats(username: str):
    stats = await client.get_aggregated_stats(username)
    if not stats or "error" in stats:
        raise HTTPException(
            status_code=404, detail=stats.get("error", "User not found")
        )
    return stats


@router.get("/heatmap/{username}")
async def get_codeforces_heatmap(username: str):
    data = await client.get_heatmap_data(username)
    if not data or "error" in data:
        raise HTTPException(
            status_code=404, detail=data.get("error", "User not found")
        )
    return data


@router.get("/recent/{username}")
async def get_codeforces_recent(username: str):
    data = await client.get_recent_accepted(username)
    if not data or "error" in data:
        raise HTTPException(
            status_code=404, detail=data.get("error", "User not found")
        )
    return data

import asyncio
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import httpx


class CodeforcesClient:
    def __init__(self):
        self.base_url = "https://codeforces.com/api"
        self.headers = {
            "User-Agent": "Portfolio-App/1.0",
        }

    async def _get(self, endpoint: str, params: Dict[str, Any]) -> Dict[str, Any]:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/{endpoint}",
                params=params,
                headers=self.headers,
                timeout=15.0,
            )
            if response.status_code != 200:
                return {"error": f"Codeforces API error: {response.status_code}"}
            data = response.json()
            if data.get("status") != "OK":
                return {"error": data.get("comment", "Codeforces API request failed")}
            return data

    async def get_user_info(self, handle: str) -> Dict[str, Any]:
        data = await self._get("user.info", {"handles": handle})
        if "error" in data:
            return data
        result = data.get("result", [])
        if not result:
            return {"error": "User not found"}
        return result[0]

    async def get_user_rating(self, handle: str) -> List[Dict[str, Any]] | Dict[str, Any]:
        data = await self._get("user.rating", {"handle": handle})
        if "error" in data:
            return data
        return data.get("result", [])

    async def get_user_submissions(
        self, handle: str, count: int = 10000
    ) -> List[Dict[str, Any]] | Dict[str, Any]:
        data = await self._get(
            "user.status", {"handle": handle, "from": 1, "count": count}
        )
        if "error" in data:
            return data
        return data.get("result", [])

    @staticmethod
    def _extract_solved_problems(submissions: List[Dict[str, Any]]) -> Dict[tuple, Dict[str, Any]]:
        solved: Dict[tuple, Dict[str, Any]] = {}
        for sub in submissions:
            if sub.get("verdict") != "OK":
                continue
            problem = sub.get("problem", {})
            key = (
                problem.get("contestId"),
                problem.get("index"),
                problem.get("name"),
            )
            if key not in solved:
                solved[key] = problem
        return solved

    @staticmethod
    def _build_rating_buckets(solved_problems: Dict[tuple, Dict[str, Any]]) -> List[Dict[str, Any]]:
        buckets = {
            "800 - 900": 0,
            "1000 - 1100": 0,
            "1200 - 1300": 0,
            "1400+": 0,
        }
        for problem in solved_problems.values():
            rating = problem.get("rating")
            if rating is None:
                continue
            if rating <= 900:
                buckets["800 - 900"] += 1
            elif rating <= 1100:
                buckets["1000 - 1100"] += 1
            elif rating <= 1300:
                buckets["1200 - 1300"] += 1
            else:
                buckets["1400+"] += 1

        tiers = {
            "800 - 900": "Foundational",
            "1000 - 1100": "Standard",
            "1200 - 1300": "Competitive",
            "1400+": "Advanced",
        }
        return [
            {"label": label, "tier": tiers[label], "count": count}
            for label, count in buckets.items()
        ]

    @staticmethod
    def _build_submission_calendar(submissions: List[Dict[str, Any]]) -> Dict[str, int]:
        calendar: Dict[str, int] = {}
        for sub in submissions:
            ts = sub.get("creationTimeSeconds")
            if not ts:
                continue
            date_key = datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")
            calendar[date_key] = calendar.get(date_key, 0) + 1
        return calendar

    async def get_aggregated_stats(self, handle: str) -> Dict[str, Any]:
        user_info = await self.get_user_info(handle)
        if "error" in user_info:
            return user_info

        await asyncio.sleep(0.25)
        rating_history = await self.get_user_rating(handle)
        if isinstance(rating_history, dict) and "error" in rating_history:
            return rating_history

        await asyncio.sleep(0.25)
        submissions = await self.get_user_submissions(handle)
        if isinstance(submissions, dict) and "error" in submissions:
            return submissions

        solved_problems = self._extract_solved_problems(submissions)
        tag_counts = Counter(
            tag
            for problem in solved_problems.values()
            for tag in problem.get("tags", [])
        )

        formatted_history = [
            {
                "contestId": item.get("contestId"),
                "contestName": item.get("contestName"),
                "rank": item.get("rank"),
                "oldRating": item.get("oldRating"),
                "newRating": item.get("newRating"),
                "timestamp": item.get("ratingUpdateTimeSeconds"),
            }
            for item in rating_history
        ]

        return {
            "username": user_info.get("handle", handle),
            "handle": user_info.get("handle", handle),
            "rating": user_info.get("rating", 0),
            "max_rating": user_info.get("maxRating", 0),
            "rank": user_info.get("rank", "unrated"),
            "max_rank": user_info.get("maxRank", "unrated"),
            "avatar": user_info.get("titlePhoto") or user_info.get("avatar"),
            "contests_count": len(formatted_history),
            "total_solved": len(solved_problems),
            "total_submissions": len(submissions),
            "rating_buckets": self._build_rating_buckets(solved_problems),
            "top_tags": [
                {"tag": tag, "count": count} for tag, count in tag_counts.most_common(8)
            ],
            "rating_history": formatted_history,
        }

    async def get_heatmap_data(self, handle: str) -> Dict[str, Any]:
        submissions = await self.get_user_submissions(handle)
        if isinstance(submissions, dict) and "error" in submissions:
            return submissions
        return {"submissionCalendar": self._build_submission_calendar(submissions)}

    async def get_recent_accepted(self, handle: str, limit: int = 12) -> Dict[str, Any]:
        submissions = await self.get_user_submissions(handle, count=100)
        if isinstance(submissions, dict) and "error" in submissions:
            return submissions

        recent: List[Dict[str, Any]] = []
        seen = set()
        for sub in submissions:
            if sub.get("verdict") != "OK":
                continue
            problem = sub.get("problem", {})
            key = (
                problem.get("contestId"),
                problem.get("index"),
                problem.get("name"),
            )
            if key in seen:
                continue
            seen.add(key)
            recent.append(
                {
                    "id": sub.get("id"),
                    "contestId": problem.get("contestId"),
                    "index": problem.get("index"),
                    "name": problem.get("name"),
                    "rating": problem.get("rating"),
                    "tags": problem.get("tags", []),
                    "language": sub.get("programmingLanguage"),
                    "timestamp": sub.get("creationTimeSeconds"),
                }
            )
            if len(recent) >= limit:
                break

        return {"recentSubmissions": recent}

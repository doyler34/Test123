"""
Reddit Sentiment Service
=========================
Fetches posts from r/albiononline and computes:
  - Per-post sentiment score (-1 to +1)
  - Gank mention count
  - Zone / item mention extraction
  - Aggregate gank hotspot score per zone

Uses keyword-rule sentiment (no external NLP dependency).
"""

from __future__ import annotations
import asyncio
import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from ..config import get_settings
from .cache_service import cache

settings = get_settings()
log = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# Sentiment keyword rules
# ─────────────────────────────────────────────────────────────

POSITIVE_TOKENS = [
    "profit", "silver", "good market", "made bank", "rich", "buy order filled",
    "sell order", "nice gains", "trade route", "crafting bonus",
]
NEGATIVE_TOKENS = [
    "ganked", "killed", "died", "lost everything", "zerg", "camped",
    "choke", "blob", "unstoppable", "avoid", "dangerous",
    "gank squad", "roaming", "red zone death",
]
GANK_TOKENS = [
    "gank", "ganked", "killed", "camped", "zerg", "roaming gank",
    "blob", "red zone death", "lost cargo",
]

# Albion zones mentioned in posts
KNOWN_ZONES = [
    "caerleon", "bridgewatch", "fort sterling", "lymhurst", "martlock",
    "thetford", "brecilien", "royal road", "black zone", "red zone",
    "roads of avalon", "outland", "mists",
]

# Item keywords
KNOWN_ITEMS = [
    "planks", "metal bar", "cloth", "leather", "stone", "ore", "fiber",
    "t4", "t5", "t6", "t7", "t8", "transport ox", "mammoth",
    "resource", "refined", "food", "potion",
]


class RedditSentimentService:

    def __init__(self) -> None:
        self._http: Optional[httpx.AsyncClient] = None

    async def _client(self) -> httpx.AsyncClient:
        if self._http is None or self._http.is_closed:
            self._http = httpx.AsyncClient(
                timeout=httpx.Timeout(20.0),
                headers={
                    "User-Agent": settings.REDDIT_USER_AGENT,
                },
            )
        return self._http

    # ─────────────────────────────────────────────────────────
    # Fetch posts
    # ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=2, min=2, max=30))
    async def fetch_recent_posts(
        self,
        subreddit: str = None,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        sub = subreddit or settings.REDDIT_SUBREDDIT
        cache_key = f"reddit:{sub}:{limit}"
        cached = await cache.get(cache_key)
        if cached:
            return cached

        # Use Reddit JSON API (no auth needed for public read)
        url = f"https://www.reddit.com/r/{sub}/new.json?limit={limit}"
        client = await self._client()

        try:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            posts = [p["data"] for p in data["data"]["children"]]
            await cache.set(cache_key, posts, ttl=settings.SENTIMENT_TTL)
            return posts
        except Exception as exc:
            log.warning("Reddit fetch failed: %s", exc)
            return []

    # ─────────────────────────────────────────────────────────
    # Sentiment analysis
    # ─────────────────────────────────────────────────────────

    def analyse_post(self, post: Dict[str, Any]) -> Dict[str, Any]:
        title = (post.get("title") or "").lower()
        body  = (post.get("selftext") or "").lower()
        text  = title + " " + body

        sentiment  = self._score_sentiment(text)
        gank_count = self._count_ganks(text)
        zones      = self._extract_zones(text)
        items      = self._extract_items(text)
        ts         = post.get("created_utc", 0)
        created    = datetime.fromtimestamp(ts, tz=timezone.utc) if ts else datetime.now(timezone.utc)

        return {
            "reddit_id":       post.get("id", ""),
            "title":           post.get("title", ""),
            "body":            post.get("selftext", "")[:2000],
            "score":           post.get("score", 0),
            "num_comments":    post.get("num_comments", 0),
            "created_utc":     created.isoformat(),
            "sentiment_score": round(sentiment, 4),
            "gank_mentions":   gank_count,
            "zone_mentions":   zones,
            "item_mentions":   items,
        }

    def analyse_batch(self, posts: List[Dict]) -> List[Dict]:
        return [self.analyse_post(p) for p in posts]

    # ─────────────────────────────────────────────────────────
    # Zone-level gank score
    # ─────────────────────────────────────────────────────────

    def zone_gank_score(self, analyses: List[Dict], zone: str) -> float:
        """
        0-1 gank threat score for a zone.
        Higher = more posts mentioning zone + gank.
        """
        zone_lower = zone.lower()
        total_weight = 0.0
        gank_weight  = 0.0

        for a in analyses:
            if zone_lower not in [z.lower() for z in (a.get("zone_mentions") or [])]:
                continue
            post_score = max(a.get("score", 0), 1)
            log_weight = 1 + __import__("math").log10(post_score)
            total_weight += log_weight
            gank_weight  += log_weight * a.get("gank_mentions", 0)

        if total_weight == 0:
            return 0.0
        return min(gank_weight / (total_weight * 10), 1.0)

    def global_sentiment_multiplier(self, analyses: List[Dict]) -> float:
        """
        Returns sentiment multiplier (0-2, centred at 1.0).
        Used in prediction model as SentimentMultiplier.
        """
        if not analyses:
            return 1.0
        scores = [a.get("sentiment_score", 0) for a in analyses]
        avg = sum(scores) / len(scores)
        # Map [-1, +1] → [0.8, 1.2]
        return round(1.0 + avg * 0.2, 4)

    # ─────────────────────────────────────────────────────────
    # Helpers
    # ─────────────────────────────────────────────────────────

    def _score_sentiment(self, text: str) -> float:
        pos = sum(1 for t in POSITIVE_TOKENS if t in text)
        neg = sum(1 for t in NEGATIVE_TOKENS if t in text)
        total = pos + neg
        if total == 0:
            return 0.0
        return (pos - neg) / total

    def _count_ganks(self, text: str) -> int:
        return sum(1 for t in GANK_TOKENS if t in text)

    def _extract_zones(self, text: str) -> List[str]:
        return [z for z in KNOWN_ZONES if z in text]

    def _extract_items(self, text: str) -> List[str]:
        return [i for i in KNOWN_ITEMS if i in text]

    async def close(self) -> None:
        if self._http and not self._http.is_closed:
            await self._http.aclose()

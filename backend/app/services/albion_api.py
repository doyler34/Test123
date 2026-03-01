"""
Albion Online Data Project API service
https://www.albion-online-data.com/

Endpoints used:
  GET /api/v2/stats/prices/{item_ids}?locations={cities}&qualities={qs}
  GET /api/v2/stats/history/{item_ids}?locations={cities}&time-scale=6

Killboard API:
  GET https://killboard.game.albiononline.com/api/recent-kills?offset=0&limit=51
"""

from __future__ import annotations
import asyncio
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from ..config import get_settings
from .cache_service import cache

settings = get_settings()
log = logging.getLogger(__name__)

# Chunk size for item_id batching (API limit ~50 per request)
BATCH_SIZE = 50


class AlbionDataService:

    def __init__(self) -> None:
        self._http: Optional[httpx.AsyncClient] = None

    async def _client(self) -> httpx.AsyncClient:
        if self._http is None or self._http.is_closed:
            self._http = httpx.AsyncClient(
                timeout=httpx.Timeout(15.0),
                headers={"User-Agent": "AlbionEconomicEngine/1.0"},
            )
        return self._http

    # ─────────────────────────────────────────────────────────
    # Market prices
    # ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def get_prices(
        self,
        item_ids: List[str],
        cities: Optional[List[str]] = None,
        qualities: Optional[List[int]] = None,
    ) -> List[Dict[str, Any]]:
        cache_key = f"prices:{','.join(sorted(item_ids))}"
        cached = await cache.get(cache_key)
        if cached:
            return cached

        cities     = cities or settings.CITIES
        qualities  = qualities or [1, 2, 3]
        city_str   = ",".join(c.replace(" ", "%20") for c in cities)
        quality_str = ",".join(str(q) for q in qualities)

        all_results: List[Dict] = []
        client = await self._client()

        for i in range(0, len(item_ids), BATCH_SIZE):
            batch = item_ids[i : i + BATCH_SIZE]
            ids_str = ",".join(batch)
            url = (
                f"{settings.ALBION_DATA_BASE_URL}/stats/prices/{ids_str}"
                f"?locations={city_str}&qualities={quality_str}"
            )
            try:
                resp = await client.get(url)
                resp.raise_for_status()
                all_results.extend(resp.json())
            except httpx.HTTPStatusError as exc:
                log.warning("Albion API price error %s: %s", exc.response.status_code, ids_str)
            await asyncio.sleep(0.1)   # polite rate limiting

        await cache.set(cache_key, all_results, ttl=settings.MARKET_PRICE_TTL)
        return all_results

    # ─────────────────────────────────────────────────────────
    # Price history (OHLCV)
    # ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def get_history(
        self,
        item_ids: List[str],
        cities: Optional[List[str]] = None,
        time_scale: int = 6,   # 1=1h, 6=6h, 24=1d
    ) -> List[Dict[str, Any]]:
        cache_key = f"history:{','.join(sorted(item_ids))}:{time_scale}"
        cached = await cache.get(cache_key)
        if cached:
            return cached

        cities    = cities or settings.CITIES
        city_str  = ",".join(c.replace(" ", "%20") for c in cities)
        all_results: List[Dict] = []
        client = await self._client()

        for i in range(0, len(item_ids), BATCH_SIZE):
            batch = item_ids[i : i + BATCH_SIZE]
            ids_str = ",".join(batch)
            url = (
                f"{settings.ALBION_DATA_BASE_URL}/stats/history/{ids_str}"
                f"?locations={city_str}&time-scale={time_scale}"
            )
            try:
                resp = await client.get(url)
                resp.raise_for_status()
                all_results.extend(resp.json())
            except httpx.HTTPStatusError as exc:
                log.warning("Albion API history error %s: %s", exc.response.status_code, ids_str)
            await asyncio.sleep(0.1)

        ttl = settings.MARKET_PRICE_TTL * 12  # history cached longer
        await cache.set(cache_key, all_results, ttl=ttl)
        return all_results

    # ─────────────────────────────────────────────────────────
    # Item dump (name + ID catalog)
    # ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=30))
    async def get_items_catalog(self) -> List[Dict[str, Any]]:
        cache_key = "items_catalog"
        cached = await cache.get(cache_key)
        if cached:
            return cached

        client = await self._client()
        try:
            resp = await client.get(settings.ALBION_ITEMS_DUMP_URL)
            resp.raise_for_status()
            data = resp.json()
            await cache.set(cache_key, data, ttl=86400)   # 24h
            return data
        except Exception as exc:
            log.error("Failed to fetch item catalog: %s", exc)
            return []

    # ─────────────────────────────────────────────────────────
    # Kill board — recent kills
    # ─────────────────────────────────────────────────────────

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def get_recent_kills(self, limit: int = 51) -> List[Dict[str, Any]]:
        cache_key = f"recent_kills:{limit}"
        cached = await cache.get(cache_key)
        if cached:
            return cached

        client = await self._client()
        url = f"{settings.ALBION_KILLBOARD_BASE_URL}/recent-kills?offset=0&limit={limit}"
        try:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            kills = data if isinstance(data, list) else data.get("data", [])
            await cache.set(cache_key, kills, ttl=settings.KILL_ACTIVITY_TTL)
            return kills
        except Exception as exc:
            log.warning("Killboard fetch failed: %s", exc)
            return []

    def compute_kill_activity_score(
        self,
        kills: List[Dict],
        zone_name: str,
        window_hours: int = 6,
    ) -> float:
        """
        0-1 score for kill activity in a zone over the last `window_hours`.
        Normalised against a ceiling of 50 kills/6h.
        """
        now = datetime.now(timezone.utc)
        count = 0
        for kill in kills:
            try:
                ts_str = kill.get("TimeStamp") or kill.get("time_stamp", "")
                if not ts_str:
                    continue
                ts = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
                age_hours = (now - ts).total_seconds() / 3600
                if age_hours > window_hours:
                    continue
                victim_zone = (
                    kill.get("Location", "")
                    or (kill.get("Killer", {}) or {}).get("AverageItemPower", "")
                )
                if zone_name.lower() in str(victim_zone).lower():
                    count += 1
            except Exception:
                continue
        return min(count / 50, 1.0)

    async def close(self) -> None:
        if self._http and not self._http.is_closed:
            await self._http.aclose()

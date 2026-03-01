"""
Redis cache service — typed, prefix-namespaced.
"""
from __future__ import annotations
import json
from typing import Any, Optional
import redis.asyncio as aioredis
from ..config import get_settings

settings = get_settings()

_PREFIX = "albion:"


class CacheService:
    def __init__(self) -> None:
        self._client: Optional[aioredis.Redis] = None

    async def client(self) -> aioredis.Redis:
        if self._client is None:
            self._client = aioredis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
            )
        return self._client

    async def get(self, key: str) -> Optional[Any]:
        r = await self.client()
        raw = await r.get(_PREFIX + key)
        if raw is None:
            return None
        return json.loads(raw)

    async def set(self, key: str, value: Any, ttl: int = 300) -> None:
        r = await self.client()
        await r.set(_PREFIX + key, json.dumps(value), ex=ttl)

    async def delete(self, key: str) -> None:
        r = await self.client()
        await r.delete(_PREFIX + key)

    async def exists(self, key: str) -> bool:
        r = await self.client()
        return bool(await r.exists(_PREFIX + key))

    async def close(self) -> None:
        if self._client:
            await self._client.aclose()
            self._client = None


cache = CacheService()

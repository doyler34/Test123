"""
Market + Prediction API
========================
GET /market/opportunities   — top flip/transport opportunities
GET /market/prices/{item}   — live prices across all cities
GET /market/predictions     — 7d + 30d forecasts
GET /market/sentiment       — current Reddit sentiment summary
GET /market/patches         — recent patch impacts
"""

from __future__ import annotations
import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import UserProfile, Item
from ..engines.market_profit import MarketProfitEngine, PricePoint, FlipOpportunity
from ..engines.prediction import PredictionEngine, OHLCV
from ..engines.patch_impact import PatchImpactEngine
from ..services.albion_api import AlbionDataService
from ..services.reddit_service import RedditSentimentService
from ..services.cache_service import cache
from ..config import get_settings

settings = get_settings()
log = logging.getLogger(__name__)
router = APIRouter(prefix="/market", tags=["Market"])

_albion_svc  = AlbionDataService()
_reddit_svc  = RedditSentimentService()
_pred_engine = PredictionEngine()
_patch_engine = PatchImpactEngine()

# High-traffic items tracked by default
DEFAULT_ITEMS = [
    "T4_PLANKS", "T5_PLANKS", "T6_PLANKS",
    "T4_METALBAR", "T5_METALBAR", "T6_METALBAR",
    "T4_CLOTH", "T5_CLOTH", "T6_CLOTH",
    "T4_LEATHER", "T5_LEATHER", "T6_LEATHER",
    "T4_STONEBLOCK", "T5_STONEBLOCK",
    "T4_HIDE", "T5_HIDE", "T6_HIDE",
    "T4_FIBER", "T5_FIBER", "T6_FIBER",
    "T4_ORE", "T5_ORE", "T6_ORE",
    "T4_WOOD", "T5_WOOD", "T6_WOOD",
]

ITEM_WEIGHTS = {
    "T4_PLANKS": 0.2, "T5_PLANKS": 0.2, "T6_PLANKS": 0.2,
    "T4_METALBAR": 0.5, "T5_METALBAR": 0.5, "T6_METALBAR": 0.5,
}


async def _require_profile(token: str, db: AsyncSession) -> UserProfile:
    result = await db.execute(
        select(UserProfile).where(UserProfile.session_token == token)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p


def _parse_price_point(raw: dict) -> Optional[PricePoint]:
    try:
        sp = raw.get("sell_price_min", 0) or 0
        bp = raw.get("buy_price_max", 0) or 0
        if sp <= 0 and bp <= 0:
            return None
        return PricePoint(
            city=raw.get("city", ""),
            sell_price=sp,
            buy_price=bp,
            sell_volume=raw.get("sell_price_min_date", 1) and 10,  # volume not in API, estimate
            buy_volume=10,
            timestamp_age_secs=0,
        )
    except Exception:
        return None


@router.get("/opportunities")
async def get_market_opportunities(
    limit: int = Query(default=20, ge=1, le=100),
    strategy: Optional[str] = Query(default=None, description="flip|craft|transport"),
    min_roi: float = Query(default=0.05, description="Minimum ROI threshold (0-1)"),
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _require_profile(x_session_token, db)

    cache_key = f"opportunities:{profile.session_token}:{strategy}:{min_roi}"
    cached = await cache.get(cache_key)
    if cached:
        return cached

    raw_prices = await _albion_svc.get_prices(DEFAULT_ITEMS)
    posts      = await _reddit_svc.fetch_recent_posts(limit=50)
    analyses   = _reddit_svc.analyse_batch(posts)
    global_sent = _reddit_svc.global_sentiment_multiplier(analyses)

    engine = MarketProfitEngine(
        carry_weight=profile.carry_weight,
        capital=profile.available_silver,
    )

    # Group prices by item
    by_item: dict = {}
    for rec in raw_prices:
        iid = rec.get("item_id", "")
        by_item.setdefault(iid, []).append(rec)

    opportunities = []
    for item_id, recs in by_item.items():
        if strategy and strategy != "flip":
            continue
        pts = [p for p in (_parse_price_point(r) for r in recs) if p]
        if len(pts) < 2:
            continue
        weight = ITEM_WEIGHTS.get(item_id, 0.3)
        opp = engine.analyse_flip(item_id, item_id, weight, pts)
        if opp and opp.spread_pct >= min_roi * 100:
            opp_dict = opp.__dict__.copy()
            opp_dict["sentiment_boost"] = round(global_sent, 4)
            opportunities.append(opp_dict)

    # Sort by raw_profit desc
    opportunities.sort(key=lambda o: o.get("raw_profit", 0), reverse=True)
    result = {"count": len(opportunities), "opportunities": opportunities[:limit]}
    await cache.set(cache_key, result, ttl=settings.OPPORTUNITY_TTL)
    return result


@router.get("/prices/{item_id}")
async def get_item_prices(item_id: str):
    raw = await _albion_svc.get_prices([item_id.upper()])
    return {"item_id": item_id, "prices": raw}


@router.get("/predictions")
async def get_predictions(
    item_ids: str = Query(default="T5_PLANKS,T5_METALBAR,T5_CLOTH",
                          description="Comma-separated item IDs"),
    city: str = Query(default="Caerleon"),
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    await _require_profile(x_session_token, db)

    items = [i.strip().upper() for i in item_ids.split(",")]
    history_raw = await _albion_svc.get_history(items, cities=[city], time_scale=1)

    # Reddit sentiment
    posts    = await _reddit_svc.fetch_recent_posts(limit=30)
    analyses = _reddit_svc.analyse_batch(posts)
    sent_mult = _reddit_svc.global_sentiment_multiplier(analyses)

    predictions = []
    for item_id in items:
        item_history = [
            r for r in history_raw
            if r.get("item_id", "").upper() == item_id
        ]
        if not item_history:
            continue
        # Flatten data points
        candles: List[OHLCV] = []
        for rec in item_history:
            for dp in rec.get("data", []):
                candles.append(OHLCV(
                    hour=0,
                    open_price=dp.get("item_count", 0),
                    high_price=dp.get("avg_price", 0),
                    low_price=dp.get("avg_price", 0),
                    close_price=dp.get("avg_price", 0),
                    avg_price=dp.get("avg_price", 0),
                    item_count=dp.get("item_count", 0),
                ))

        if len(candles) < 5:
            continue

        outputs = _pred_engine.predict(
            history=candles,
            sentiment_mult=sent_mult,
        )
        predictions.append({
            "item_id": item_id,
            "city": city,
            "forecasts": [o.__dict__ for o in outputs],
        })

    return {"city": city, "predictions": predictions}


@router.get("/sentiment")
async def get_sentiment_summary():
    posts    = await _reddit_svc.fetch_recent_posts(limit=100)
    analyses = _reddit_svc.analyse_batch(posts)

    from ..config import get_settings
    cities = get_settings().CITIES
    zone_scores = {
        c: round(_reddit_svc.zone_gank_score(analyses, c), 4)
        for c in cities
    }
    return {
        "global_sentiment": _reddit_svc.global_sentiment_multiplier(analyses),
        "post_count":       len(analyses),
        "zone_gank_scores": zone_scores,
        "top_mentions":     analyses[:5],
    }

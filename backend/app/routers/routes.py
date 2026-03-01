"""
Route Risk API
==============
GET /routes/opportunities  — ranked routes with risk scores
GET /routes/heatmap        — kill event coordinates for map overlay
"""

from __future__ import annotations
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import UserProfile, TradeRoute
from ..engines.route_risk import RouteRiskEngine, RouteRiskInput
from ..services.albion_api import AlbionDataService
from ..services.reddit_service import RedditSentimentService
from ..services.cache_service import cache
from ..config import get_settings

settings = get_settings()
router = APIRouter(prefix="/routes", tags=["Routes"])

_risk_engine   = RouteRiskEngine()
_albion_svc    = AlbionDataService()
_reddit_svc    = RedditSentimentService()


async def _get_profile(token: str, db: AsyncSession) -> UserProfile:
    result = await db.execute(
        select(UserProfile).where(UserProfile.session_token == token)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found. Create one first.")
    return profile


@router.get("/opportunities")
async def get_route_opportunities(
    cargo_value: int = Query(default=500_000, ge=0, description="Estimated cargo value in silver"),
    raw_profit:  int = Query(default=50_000, ge=0,  description="Expected profit before risk"),
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _get_profile(x_session_token, db)

    # Fetch live data
    kills    = await _albion_svc.get_recent_kills(limit=100)
    posts    = await _reddit_svc.fetch_recent_posts(limit=50)
    analyses = _reddit_svc.analyse_batch(posts)

    # Load all routes from DB
    result = await db.execute(select(TradeRoute))
    db_routes: List[TradeRoute] = list(result.scalars().all())

    inputs: List[RouteRiskInput] = []
    for route in db_routes:
        kill_score    = _albion_svc.compute_kill_activity_score(kills, route.origin_city)
        gank_score    = _reddit_svc.zone_gank_score(analyses, route.origin_city)
        sent_mult     = _reddit_svc.global_sentiment_multiplier(analyses)
        liq_factor    = min(sent_mult, 1.5)  # use sentiment as liquidity proxy

        inputs.append(RouteRiskInput(
            origin_city=route.origin_city,
            dest_city=route.dest_city,
            zone_type=route.zone_type,
            chokepoint_count=route.chokepoint_count,
            base_travel_mins=route.base_travel_mins,
            cargo_value=cargo_value,
            raw_profit=raw_profit,
            mount_tier=profile.mount_tier,
            pvp_tolerance=profile.pvp_tolerance,
            kill_activity_score=kill_score,
            reddit_sentiment_score=gank_score,
            liquidity_factor=liq_factor,
            current_time=datetime.now(timezone.utc),
        ))

    ranked = _risk_engine.rank_routes(inputs)

    return {
        "profile_city": profile.home_city,
        "pvp_filter":   profile.pvp_tolerance,
        "count":        len(ranked),
        "routes": [
            {
                "origin":           r.origin_city,
                "dest":             r.dest_city,
                "zone_type":        r.zone_type,
                "risk_label":       r.risk_label,
                "base_risk":        r.base_risk,
                "adjusted_risk":    r.adjusted_risk,
                "expected_loss":    r.expected_loss,
                "risk_adj_profit":  r.risk_adj_profit,
                "route_score":      r.route_score,
                "travel_mins":      r.travel_time_mins,
                "kill_activity":    r.kill_activity_score,
                "gank_sentiment":   r.reddit_sentiment_score,
                "mount_escape":     r.mount_escape_factor,
                "tod_factor":       r.time_of_day_factor,
            }
            for r in ranked
        ],
    }


@router.get("/heatmap")
async def get_kill_heatmap():
    """Returns kill events with coordinates for map overlay."""
    cache_key = "heatmap:kills"
    cached = await cache.get(cache_key)
    if cached:
        return cached

    kills = await _albion_svc.get_recent_kills(limit=200)
    points = []
    for k in kills:
        try:
            points.append({
                "zone":       k.get("Location", "Unknown"),
                "cargo":      k.get("TotalVictimKillFame", 0),
                "attackers":  k.get("numberOfParticipants", 1),
                "time":       k.get("TimeStamp", ""),
            })
        except Exception:
            continue

    result = {"total": len(points), "kills": points}
    await cache.set(cache_key, result, ttl=settings.KILL_ACTIVITY_TTL)
    return result

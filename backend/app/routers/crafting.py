"""
Crafting API
=============
GET /crafting/chain/{item_id}   — full ingredient tree + profit at each city
GET /crafting/best              — top crafting opportunities for user profile
"""

from __future__ import annotations
from typing import List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import UserProfile
from ..engines.market_profit import MarketProfitEngine, CraftRecipe, CraftIngredient
from ..services.albion_api import AlbionDataService
from ..services.wiki_service import WikiCraftingService
from ..config import get_settings

settings = get_settings()
router = APIRouter(prefix="/crafting", tags=["Crafting"])

_albion_svc = AlbionDataService()
_wiki_svc   = WikiCraftingService()


async def _require_profile(token: str, db: AsyncSession) -> UserProfile:
    result = await db.execute(
        select(UserProfile).where(UserProfile.session_token == token)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p


@router.get("/chain/{item_id}")
async def get_crafting_chain(
    item_id: str,
    craft_city: Optional[str] = Query(default=None),
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _require_profile(x_session_token, db)
    item_id = item_id.upper()

    recipe = _wiki_svc.get_recipe(item_id)
    if not recipe:
        raise HTTPException(status_code=404, detail=f"Recipe not found for {item_id}")

    # Determine best craft city if not specified
    if not craft_city:
        craft_city, _ = _wiki_svc.cheapest_craft_city(recipe["subcategory"])

    # Gather all ingredient IDs to fetch prices
    ingredient_ids = [ing["id"] for ing in recipe["ingredients"]] + [item_id]
    raw_prices = await _albion_svc.get_prices(ingredient_ids)

    # Build price map: {albion_id: min_sell_price across cities}
    price_map: dict = {}
    for rec in raw_prices:
        iid = rec.get("item_id", "")
        sp  = rec.get("sell_price_min", 0) or 0
        if sp > 0 and (iid not in price_map or price_map[iid] > sp):
            price_map[iid] = sp

    # Build ingredient tree
    tree = _wiki_svc.build_ingredient_tree(item_id, price_map, craft_city)

    # Compute profit across all cities
    city_profits = []
    for city in settings.CITIES:
        eff_cost = _wiki_svc.effective_craft_cost(item_id, price_map, city)
        sell_price = price_map.get(item_id, 0)
        if eff_cost and sell_price > eff_cost:
            city_profits.append({
                "city": city,
                "effective_cost": eff_cost,
                "sell_price":     sell_price,
                "profit":         sell_price - eff_cost,
                "roi_pct":        round((sell_price - eff_cost) / eff_cost * 100, 2),
            })

    city_profits.sort(key=lambda x: x["profit"], reverse=True)

    return {
        "item_id":        item_id,
        "recipe":         recipe,
        "ingredient_tree": tree,
        "price_map":      price_map,
        "craft_city":     craft_city,
        "city_profits":   city_profits,
    }


@router.get("/best")
async def get_best_crafting_opportunities(
    limit: int = Query(default=10, ge=1, le=50),
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _require_profile(x_session_token, db)

    all_recipes = _wiki_svc.all_recipes()

    # Collect all unique item IDs needed
    all_ids: set = set()
    for rid, recipe in all_recipes.items():
        all_ids.add(rid)
        for ing in recipe["ingredients"]:
            all_ids.add(ing["id"])

    raw_prices = await _albion_svc.get_prices(list(all_ids))

    # Build price map
    price_map: dict = {}
    for rec in raw_prices:
        iid = rec.get("item_id", "")
        sp  = rec.get("sell_price_min", 0) or 0
        if sp > 0 and (iid not in price_map or price_map[iid] > sp):
            price_map[iid] = sp

    engine = MarketProfitEngine(
        carry_weight=profile.carry_weight,
        capital=profile.available_silver,
    )

    results = []
    for item_id, recipe in all_recipes.items():
        best_city, return_rate = _wiki_svc.cheapest_craft_city(recipe["subcategory"])
        eff_cost   = _wiki_svc.effective_craft_cost(item_id, price_map, best_city)
        sell_price = price_map.get(item_id, 0)

        if not eff_cost or sell_price <= eff_cost:
            continue

        profit  = (sell_price - eff_cost) * recipe["output_qty"]
        roi_pct = profit / eff_cost if eff_cost > 0 else 0

        results.append({
            "item_id":       item_id,
            "craft_city":    best_city,
            "return_rate":   return_rate,
            "effective_cost": eff_cost,
            "sell_price":    sell_price,
            "profit":        profit,
            "roi_pct":       round(roi_pct * 100, 2),
        })

    results.sort(key=lambda x: x["profit"], reverse=True)
    return {"count": len(results), "opportunities": results[:limit]}

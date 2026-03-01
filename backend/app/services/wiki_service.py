"""
Wiki Crafting Service
======================
Fetches crafting recipes from the Albion Online Wiki
or from the static item dump JSON used as a fallback.

Real wiki URL pattern:
  https://wiki.albiononline.com/wiki/{Item_Name}

For production use, recipes come from the ao-bin-dumps JSON
which includes item relationships in a structured format.

This service provides:
  - build_recipe_tree(albion_id) → nested ingredient tree
  - cheapest_craft_city(recipe) → city with best return bonus
  - effective_craft_cost(recipe, city, ingredient_prices) → integer cost
"""

from __future__ import annotations
import logging
from typing import Any, Dict, List, Optional, Tuple

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from ..config import get_settings
from .cache_service import cache

settings = get_settings()
log = logging.getLogger(__name__)

# ─────────────────────────────────────────────────────────────
# Static crafting data  (core recipes hardcoded for reliability)
# ─────────────────────────────────────────────────────────────

# Format: output_albion_id → {qty, silver_cost, subcategory, ingredients: [{id, qty, returnable}]}
CORE_RECIPES: Dict[str, Dict] = {
    # T4 Planks
    "T4_PLANKS": {
        "output_qty": 1, "silver_cost": 45, "subcategory": "planks",
        "ingredients": [{"id": "T4_WOOD", "qty": 4, "returnable": True}],
    },
    "T5_PLANKS": {
        "output_qty": 1, "silver_cost": 90, "subcategory": "planks",
        "ingredients": [{"id": "T5_WOOD", "qty": 4, "returnable": True},
                        {"id": "T4_PLANKS", "qty": 1, "returnable": True}],
    },
    "T6_PLANKS": {
        "output_qty": 1, "silver_cost": 180, "subcategory": "planks",
        "ingredients": [{"id": "T6_WOOD", "qty": 4, "returnable": True},
                        {"id": "T5_PLANKS", "qty": 1, "returnable": True}],
    },
    # T4 Metal Bar
    "T4_METALBAR": {
        "output_qty": 1, "silver_cost": 45, "subcategory": "metal_bar",
        "ingredients": [{"id": "T4_ORE", "qty": 4, "returnable": True}],
    },
    "T5_METALBAR": {
        "output_qty": 1, "silver_cost": 90, "subcategory": "metal_bar",
        "ingredients": [{"id": "T5_ORE", "qty": 4, "returnable": True},
                        {"id": "T4_METALBAR", "qty": 1, "returnable": True}],
    },
    "T6_METALBAR": {
        "output_qty": 1, "silver_cost": 180, "subcategory": "metal_bar",
        "ingredients": [{"id": "T6_ORE", "qty": 4, "returnable": True},
                        {"id": "T5_METALBAR", "qty": 1, "returnable": True}],
    },
    # T4 Cloth
    "T4_CLOTH": {
        "output_qty": 1, "silver_cost": 45, "subcategory": "cloth",
        "ingredients": [{"id": "T4_FIBER", "qty": 4, "returnable": True}],
    },
    "T5_CLOTH": {
        "output_qty": 1, "silver_cost": 90, "subcategory": "cloth",
        "ingredients": [{"id": "T5_FIBER", "qty": 4, "returnable": True},
                        {"id": "T4_CLOTH", "qty": 1, "returnable": True}],
    },
    # T4 Leather
    "T4_LEATHER": {
        "output_qty": 1, "silver_cost": 45, "subcategory": "leather",
        "ingredients": [{"id": "T4_HIDE", "qty": 4, "returnable": True}],
    },
    "T5_LEATHER": {
        "output_qty": 1, "silver_cost": 90, "subcategory": "leather",
        "ingredients": [{"id": "T5_HIDE", "qty": 4, "returnable": True},
                        {"id": "T4_LEATHER", "qty": 1, "returnable": True}],
    },
    # T4 Stone Block
    "T4_STONEBLOCK": {
        "output_qty": 1, "silver_cost": 45, "subcategory": "rock",
        "ingredients": [{"id": "T4_ROCK", "qty": 4, "returnable": True}],
    },
    # T5 Food (example)
    "T5_MEAL_OMELETTE": {
        "output_qty": 10, "silver_cost": 500, "subcategory": "food",
        "ingredients": [{"id": "T5_MEAT", "qty": 3, "returnable": False},
                        {"id": "T5_VEGETABLE", "qty": 2, "returnable": False}],
    },
}

# City bonus mapping  {city → {subcategory → return_rate}}
CITY_BONUSES: Dict[str, Dict[str, float]] = {
    "Fort Sterling":  {"hide": 0.30, "leather": 0.30, "leather_armor": 0.30},
    "Lymhurst":       {"fiber": 0.30, "cloth": 0.30, "cloth_armor": 0.30},
    "Bridgewatch":    {"stone": 0.30, "rock": 0.30},
    "Martlock":       {"wood": 0.30, "planks": 0.30, "offhand": 0.30},
    "Thetford":       {"ore": 0.30, "metal_bar": 0.30, "plate_armor": 0.30},
}


class WikiCraftingService:

    def get_recipe(self, albion_id: str) -> Optional[Dict]:
        """Return recipe dict or None if not in static data."""
        return CORE_RECIPES.get(albion_id.upper())

    def all_recipes(self) -> Dict[str, Dict]:
        return CORE_RECIPES

    def cheapest_craft_city(self, subcategory: str) -> Tuple[str, float]:
        """Returns (city, return_rate) with highest bonus for this subcategory."""
        best_city = "Caerleon"
        best_rate = 0.0
        for city, bonuses in CITY_BONUSES.items():
            rate = bonuses.get(subcategory, 0.0)
            if rate > best_rate:
                best_rate = rate
                best_city = city
        return best_city, best_rate

    def effective_craft_cost(
        self,
        albion_id: str,
        ingredient_prices: Dict[str, int],   # {albion_id: price_per_unit}
        craft_city: str,
    ) -> Optional[int]:
        recipe = self.get_recipe(albion_id)
        if not recipe:
            return None

        subcategory = recipe.get("subcategory", "")
        return_rate = CITY_BONUSES.get(craft_city, {}).get(subcategory, 0.0)

        raw_cost = sum(
            ingredient_prices.get(ing["id"], 0) * ing["qty"]
            for ing in recipe["ingredients"]
        )
        returnable_cost = sum(
            ingredient_prices.get(ing["id"], 0) * ing["qty"]
            for ing in recipe["ingredients"]
            if ing.get("returnable", True)
        )
        return_bonus = int(returnable_cost * return_rate)
        return raw_cost + recipe["silver_cost"] - return_bonus

    def build_ingredient_tree(
        self,
        albion_id: str,
        ingredient_prices: Dict[str, int],
        craft_city: str,
        depth: int = 0,
    ) -> Dict:
        """Recursive ingredient breakdown with costs at each level."""
        recipe = self.get_recipe(albion_id)
        if not recipe or depth > 4:
            return {
                "albion_id": albion_id,
                "is_leaf": True,
                "market_price": ingredient_prices.get(albion_id, 0),
            }

        children = []
        for ing in recipe["ingredients"]:
            sub_tree = self.build_ingredient_tree(
                ing["id"], ingredient_prices, craft_city, depth + 1
            )
            children.append({
                "albion_id": ing["id"],
                "quantity": ing["qty"],
                "returnable": ing.get("returnable", True),
                "unit_price": ingredient_prices.get(ing["id"], 0),
                "total_cost": ingredient_prices.get(ing["id"], 0) * ing["qty"],
                "subtree": sub_tree,
            })

        effective_cost = self.effective_craft_cost(albion_id, ingredient_prices, craft_city)
        return {
            "albion_id": albion_id,
            "is_leaf": False,
            "output_qty": recipe["output_qty"],
            "silver_cost": recipe["silver_cost"],
            "subcategory": recipe["subcategory"],
            "craft_city": craft_city,
            "effective_cost": effective_cost,
            "ingredients": children,
        }

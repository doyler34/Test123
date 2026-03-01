"""
Market + Craft Profit Engine
=============================
Returns per-item analysis:
  - Spread %
  - Volume velocity
  - Liquidity
  - Crafting cost (with city return bonus)
  - Risk-adjusted ROI
  - Suggested quantity / required capital
  - Turnover time
  - Scaling limit
  - Exit trigger
"""

from __future__ import annotations
import math
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

# ─────────────────────────────────────────────────────────────
# City crafting return-rate bonuses
# ─────────────────────────────────────────────────────────────
CITY_BONUSES: Dict[str, Dict[str, float]] = {
    "Fort Sterling":  {"hide": 0.30, "leather": 0.30, "leather_armor": 0.30},
    "Lymhurst":       {"fiber": 0.30, "cloth": 0.30, "cloth_armor": 0.30},
    "Bridgewatch":    {"stone": 0.30, "rock": 0.30},
    "Martlock":       {"wood": 0.30, "planks": 0.30, "offhand": 0.30},
    "Thetford":       {"ore": 0.30, "metal_bar": 0.30, "plate_armor": 0.30},
    "Caerleon":       {},
    "Brecilien":      {},
    "Black Market":   {},
}

# Tax rate on market buy orders (%)
MARKET_TAX = 0.025       # 2.5% setup fee
MARKET_SELL_TAX = 0.03   # 3.0% on sale


@dataclass
class PricePoint:
    city:          str
    sell_price:    int
    buy_price:     int
    sell_volume:   int
    buy_volume:    int
    timestamp_age_secs: float = 0   # how stale the data is


@dataclass
class CraftIngredient:
    albion_id:     str
    name:          str
    quantity:      int
    market_price:  int
    subcategory:   str
    is_returnable: bool = True


@dataclass
class CraftRecipe:
    output_albion_id: str
    output_qty:       int
    silver_cost:      int      # crafting station fee
    ingredients:      List[CraftIngredient]
    subcategory:      str


@dataclass
class FlipOpportunity:
    albion_id:           str
    item_name:           str
    buy_city:            str
    sell_city:           str
    buy_price:           int
    sell_price:          int
    raw_profit:          int
    spread_pct:          float
    volume_velocity:     float     # estimated orders/hour
    liquidity_score:     float     # 0-1
    required_capital:    int
    suggested_quantity:  int
    turnover_hours:      float
    scaling_limit:       int
    exit_trigger:        str
    strategy:            str = "flip"


@dataclass
class CraftOpportunity:
    albion_id:           str
    item_name:           str
    craft_city:          str
    sell_city:           str
    crafting_cost:       int
    raw_ingredient_cost: int
    return_bonus_value:  int
    effective_cost:      int
    sell_price:          int
    raw_profit:          int
    roi_pct:             float
    required_capital:    int
    suggested_quantity:  int
    turnover_hours:      float
    scaling_limit:       int
    exit_trigger:        str
    strategy:            str = "craft"


class MarketProfitEngine:

    def __init__(self, carry_weight: int = 27_000, capital: int = 1_000_000):
        self.carry_weight = carry_weight
        self.capital = capital

    # ─────────────────────────────────────────────────────────
    # Flip analysis
    # ─────────────────────────────────────────────────────────

    def analyse_flip(
        self,
        albion_id: str,
        item_name: str,
        item_weight: float,
        prices: List[PricePoint],
    ) -> Optional[FlipOpportunity]:
        """Find best buy/sell city pair for flipping."""
        if len(prices) < 2:
            return None

        best: Optional[Tuple[PricePoint, PricePoint, int]] = None

        for buy_p in prices:
            for sell_p in prices:
                if buy_p.city == sell_p.city:
                    continue
                if buy_p.buy_price <= 0 or sell_p.sell_price <= 0:
                    continue
                # Account for taxes
                effective_buy  = int(buy_p.buy_price * (1 + MARKET_TAX))
                effective_sell = int(sell_p.sell_price * (1 - MARKET_SELL_TAX))
                profit = effective_sell - effective_buy
                if best is None or profit > best[2]:
                    best = (buy_p, sell_p, profit)

        if best is None or best[2] <= 0:
            return None

        buy_p, sell_p, raw_profit = best
        buy_price    = int(buy_p.buy_price * (1 + MARKET_TAX))
        sell_price   = int(sell_p.sell_price * (1 - MARKET_SELL_TAX))
        spread_pct   = (sell_price - buy_price) / buy_price if buy_price > 0 else 0
        vol_vel      = self._volume_velocity(buy_p, sell_p)
        liquidity    = self._liquidity_score(buy_p, sell_p)
        qty          = self._suggested_qty(buy_price, item_weight)
        capital_req  = qty * buy_price
        turnover     = self._turnover_hours(vol_vel, qty)
        scaling_lim  = self._scaling_limit(buy_p, sell_p, buy_price)
        exit_trigger = self._flip_exit_trigger(spread_pct, vol_vel)

        return FlipOpportunity(
            albion_id=albion_id,
            item_name=item_name,
            buy_city=buy_p.city,
            sell_city=sell_p.city,
            buy_price=buy_price,
            sell_price=sell_price,
            raw_profit=raw_profit * qty,
            spread_pct=round(spread_pct * 100, 2),
            volume_velocity=round(vol_vel, 2),
            liquidity_score=round(liquidity, 4),
            required_capital=capital_req,
            suggested_quantity=qty,
            turnover_hours=round(turnover, 1),
            scaling_limit=scaling_lim,
            exit_trigger=exit_trigger,
        )

    # ─────────────────────────────────────────────────────────
    # Crafting analysis
    # ─────────────────────────────────────────────────────────

    def analyse_craft(
        self,
        recipe: CraftRecipe,
        item_name: str,
        item_weight: float,
        prices: List[PricePoint],
        craft_city: str,
    ) -> Optional[CraftOpportunity]:
        """Compute crafting profitability at a given city."""
        bonus = CITY_BONUSES.get(craft_city, {})
        return_rate = bonus.get(recipe.subcategory, 0.0)

        # Total raw ingredient cost
        raw_ingredient_cost = sum(
            ing.market_price * ing.quantity for ing in recipe.ingredients
        )

        # Resource return savings
        returnable_cost = sum(
            ing.market_price * ing.quantity
            for ing in recipe.ingredients if ing.is_returnable
        )
        return_bonus_value = int(returnable_cost * return_rate)
        effective_cost = (
            raw_ingredient_cost
            + recipe.silver_cost
            - return_bonus_value
        )

        # Best sell price across cities
        best_sell = max((p for p in prices if p.sell_price > 0), key=lambda p: p.sell_price, default=None)
        if best_sell is None:
            return None

        sell_price = int(best_sell.sell_price * (1 - MARKET_SELL_TAX))
        raw_profit = (sell_price * recipe.output_qty) - effective_cost
        if raw_profit <= 0:
            return None

        roi_pct   = raw_profit / effective_cost if effective_cost > 0 else 0
        qty       = self._suggested_qty(effective_cost, item_weight)
        turnover  = self._turnover_hours(
            self._volume_velocity(best_sell, best_sell), qty
        )
        scaling_lim  = self._scaling_limit_craft(effective_cost, qty)
        exit_trigger = self._craft_exit_trigger(roi_pct, return_rate)

        return CraftOpportunity(
            albion_id=recipe.output_albion_id,
            item_name=item_name,
            craft_city=craft_city,
            sell_city=best_sell.city,
            crafting_cost=recipe.silver_cost,
            raw_ingredient_cost=raw_ingredient_cost,
            return_bonus_value=return_bonus_value,
            effective_cost=effective_cost,
            sell_price=sell_price * recipe.output_qty,
            raw_profit=raw_profit,
            roi_pct=round(roi_pct * 100, 2),
            required_capital=effective_cost * qty,
            suggested_quantity=qty,
            turnover_hours=round(turnover, 1),
            scaling_limit=scaling_lim,
            exit_trigger=exit_trigger,
        )

    # ─────────────────────────────────────────────────────────
    # Risk-adjusted ROI for an opportunity
    # ─────────────────────────────────────────────────────────

    def risk_adjusted_roi(self, raw_profit: int, adjusted_risk: float, capital: int) -> float:
        expected_loss = adjusted_risk * capital
        net = raw_profit - expected_loss
        return net / capital if capital > 0 else 0.0

    # ─────────────────────────────────────────────────────────
    # Helpers
    # ─────────────────────────────────────────────────────────

    def _volume_velocity(self, buy_p: PricePoint, sell_p: PricePoint) -> float:
        """Orders per hour — approximated from volume + data staleness."""
        raw = (buy_p.buy_volume + sell_p.sell_volume) / 2
        staleness_penalty = max(1.0, buy_p.timestamp_age_secs / 3600)
        return raw / staleness_penalty

    def _liquidity_score(self, buy_p: PricePoint, sell_p: PricePoint) -> float:
        """0-1 score based on depth × velocity."""
        depth = (buy_p.buy_volume * buy_p.buy_price + sell_p.sell_volume * sell_p.sell_price)
        if depth <= 0:
            return 0.0
        return min(math.log10(depth / 1_000_000 + 1), 1.0)

    def _suggested_qty(self, unit_cost: int, item_weight: float) -> int:
        """Quantity bounded by capital and carry weight."""
        if unit_cost <= 0:
            return 1
        by_capital = max(1, int(self.capital * 0.8 / unit_cost))
        if item_weight > 0:
            by_weight = max(1, int(self.carry_weight / item_weight))
        else:
            by_weight = by_capital
        return min(by_capital, by_weight)

    def _turnover_hours(self, vol_velocity: float, qty: int) -> float:
        if vol_velocity <= 0:
            return 72.0
        return qty / vol_velocity

    def _scaling_limit(self, buy_p: PricePoint, sell_p: PricePoint, unit_cost: int) -> int:
        """Max capital deployable before moving the market."""
        market_depth = min(buy_p.buy_volume, sell_p.sell_volume)
        return market_depth * unit_cost

    def _scaling_limit_craft(self, unit_cost: int, qty: int) -> int:
        return unit_cost * qty * 10   # 10 batches as practical ceiling

    def _flip_exit_trigger(self, spread_pct: float, vol_vel: float) -> str:
        triggers = []
        if spread_pct < 0.05:
            triggers.append("spread compressed <5%")
        if vol_vel < 1:
            triggers.append("volume velocity <1/hr")
        return "; ".join(triggers) if triggers else "maintain until spread <3% or volume dries"

    def _craft_exit_trigger(self, roi_pct: float, return_rate: float) -> str:
        if roi_pct < 0.05:
            return "exit: ROI below 5% — market saturated"
        if return_rate == 0:
            return "move to bonus city for +30% return rate"
        return "exit when ingredient prices spike >15% or sell price drops >10%"

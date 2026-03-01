from pydantic import BaseModel
from typing import List, Optional


class IngredientRead(BaseModel):
    albion_id:     str
    name:          str
    quantity:      int
    market_price:  Optional[int] = None
    total_cost:    Optional[int] = None
    is_returnable: bool


class CraftingChainRead(BaseModel):
    output_albion_id:   str
    output_name:        str
    output_tier:        int
    output_qty:         int
    silver_cost:        int
    focus_cost:         int
    ingredients:        List[IngredientRead]
    best_craft_city:    str
    return_rate:        float
    effective_cost:     Optional[int] = None   # after return bonus


class CraftProfit(BaseModel):
    output_albion_id:   str
    output_name:        str
    craft_city:         str
    sell_city:          str
    crafting_cost:      int
    sell_price:         int
    raw_profit:         int
    return_bonus_value: int
    net_profit:         int
    roi_pct:            float
    turnover_hours:     float
    route_score:        float
    risk_adj_roi:       float

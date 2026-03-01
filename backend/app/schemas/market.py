from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum


class PredictionDirection(str, Enum):
    bullish = "bullish"
    bearish = "bearish"
    neutral = "neutral"


class MarketPriceRead(BaseModel):
    item_id:       int
    albion_id:     str
    item_name:     str
    city:          str
    quality:       int
    sell_price_min: int
    sell_price_max: int
    buy_price_min:  int
    buy_price_max:  int
    sell_volume:   int
    buy_volume:    int
    spread_pct:    float
    timestamp:     datetime

    model_config = {"from_attributes": True}


class PriceHistoryRead(BaseModel):
    item_id:     int
    city:        str
    quality:     int
    hour_bucket: datetime
    open_price:  int
    high_price:  int
    low_price:   int
    close_price: int
    avg_price:   int
    item_count:  int

    model_config = {"from_attributes": True}


class MarketOpportunityRead(BaseModel):
    id:                   int
    item_id:              int
    albion_id:            str
    item_name:            str
    origin_city:          str
    dest_city:            str
    strategy:             str
    buy_price:            int
    sell_price:           int
    raw_profit:           int
    crafting_cost:        Optional[int]
    spread_pct:           float
    volume_velocity:      float
    liquidity_score:      float
    risk_adj_roi:         float
    route_score:          float
    required_capital:     int
    suggested_quantity:   int
    turnover_hours:       float
    scaling_limit_silver: int
    exit_trigger:         Optional[str]
    computed_at:          datetime

    model_config = {"from_attributes": True}


class PricePredictionRead(BaseModel):
    item_id:         int
    albion_id:       str
    item_name:       str
    city:            str
    predicted_at:    datetime
    horizon_days:    int
    predicted_price: int
    current_price:   int
    direction:       PredictionDirection
    confidence_pct:  float
    exit_timing:     Optional[str]
    ma7:             Optional[int]
    ma30:            Optional[int]
    volume_momentum: Optional[float]
    patch_weight:    float
    sentiment_mult:  float
    liquidity_score: float

    model_config = {"from_attributes": True}

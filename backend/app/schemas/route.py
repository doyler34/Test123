from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class TradeRouteRead(BaseModel):
    id:                int
    origin_city:       str
    dest_city:         str
    zone_type:         str
    base_travel_mins:  int
    chokepoint_count:  int
    is_road_of_avalon: bool

    model_config = {"from_attributes": True}


class RouteRiskScoreRead(BaseModel):
    route_id:              int
    origin_city:           str
    dest_city:             str
    zone_type:             str
    zone_risk_weight:      float
    chokepoint_density:    float
    kill_activity_score:   float
    reddit_sentiment_score: float
    base_risk:             float
    adjusted_risk:         float
    time_of_day_factor:    float
    mount_escape_factor:   float
    liquidity_factor:      float
    computed_at:           datetime

    model_config = {"from_attributes": True}


class RouteOpportunityRead(BaseModel):
    route:           TradeRouteRead
    risk_score:      RouteRiskScoreRead
    top_items:       List[dict]          # [{albion_id, name, route_score, roi, profit}]
    total_route_score: float
    expected_loss_pct: float
    travel_minutes:  int
    recommended:     bool                # passes PvP filter

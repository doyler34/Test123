"""
Route Risk Engine
=================
Implements the exact formulas specified:

  BaseRisk = ZoneRiskWeight
           + ChokepointDensity     * 0.25
           + RecentKillActivityScore * 0.40
           + RedditGankSentimentScore * 0.20

  AdjustedRisk = BaseRisk
               * (1 + CargoValueAttractiveness)
               * TimeOfDayRiskFactor
               * (1 - MountEscapeFactor)

  ExpectedLoss = AdjustedRisk * CargoValue

  RiskAdjustedProfit = RawProfit - ExpectedLoss

  RouteScore = (RiskAdjustedProfit / TravelTime) * LiquidityFactor
"""

from __future__ import annotations
import math
from datetime import datetime, timezone
from dataclasses import dataclass, field
from typing import Dict, List, Optional

# ─────────────────────────────────────────────────────────────
# Constants
# ─────────────────────────────────────────────────────────────

ZONE_RISK_BASE: Dict[str, float] = {
    "blue":   0.00,
    "yellow": 0.15,
    "red":    0.45,
    "black":  0.80,
    "roads":  0.35,
}

# Mount tier → escape factor (probability of escaping gankers)
MOUNT_ESCAPE_FACTORS: Dict[int, float] = {
    1: 0.00,   # walking
    2: 0.05,
    3: 0.10,
    4: 0.15,
    5: 0.25,   # T5 swiftclaw territory
    6: 0.40,   # T6 direwolf etc.
    7: 0.55,   # T7 elite mounts
    8: 0.70,   # T8 elite / premium mounts
}

# Peak gank hours UTC (18:00-23:00 = prime time EU/NA overlap)
PEAK_HOURS_UTC = range(17, 24)
OFFPEAK_HOURS_UTC = range(3, 10)


def time_of_day_factor(now: Optional[datetime] = None) -> float:
    """1.0 = baseline. Peak: 1.35. Offpeak: 0.65."""
    if now is None:
        now = datetime.now(timezone.utc)
    hour = now.hour
    if hour in PEAK_HOURS_UTC:
        return 1.35
    if hour in OFFPEAK_HOURS_UTC:
        return 0.65
    return 1.00


@dataclass
class RouteRiskInput:
    origin_city:              str
    dest_city:                str
    zone_type:                str          # blue|yellow|red|black|roads
    chokepoint_count:         int
    base_travel_mins:         int
    cargo_value:              int          # silver
    raw_profit:               int          # silver
    mount_tier:               int
    pvp_tolerance:            str          # blue_yellow|red_allowed|black_capable
    kill_activity_score:      float = 0.0  # 0-1, from killboard
    reddit_sentiment_score:   float = 0.0  # 0-1, higher = more gank reports
    liquidity_factor:         float = 1.0  # 0-2, normalised market liquidity
    current_time:             Optional[datetime] = field(default=None)


@dataclass
class RouteRiskResult:
    origin_city:              str
    dest_city:                str
    zone_type:                str
    zone_risk_weight:         float
    chokepoint_density:       float
    kill_activity_score:      float
    reddit_sentiment_score:   float
    base_risk:                float
    cargo_attractiveness:     float
    time_of_day_factor:       float
    mount_escape_factor:      float
    adjusted_risk:            float
    expected_loss:            int
    raw_profit:               int
    risk_adj_profit:          int
    travel_time_mins:         int
    liquidity_factor:         float
    route_score:              float
    is_allowed:               bool         # passes PvP tolerance filter
    risk_label:               str          # LOW / MEDIUM / HIGH / EXTREME


class RouteRiskEngine:
    """
    Stateless engine — call `score_route` for each route.
    All inputs are explicit; no hidden state.
    """

    # Maximum chokepoint count used for normalisation (empirical)
    MAX_CHOKEPOINTS = 6

    def score_route(self, inp: RouteRiskInput) -> RouteRiskResult:
        # ── 1. PvP filter ─────────────────────────────────────
        is_allowed = self._zone_allowed(inp.zone_type, inp.pvp_tolerance)

        # ── 2. ZoneRiskWeight ─────────────────────────────────
        zone_risk = ZONE_RISK_BASE.get(inp.zone_type, 0.45)

        # ── 3. ChokepointDensity  (normalised 0-1) ────────────
        chokepoint_density = min(inp.chokepoint_count / self.MAX_CHOKEPOINTS, 1.0)

        # ── 4. BaseRisk ───────────────────────────────────────
        base_risk = (
            zone_risk
            + chokepoint_density              * 0.25
            + inp.kill_activity_score         * 0.40
            + inp.reddit_sentiment_score      * 0.20
        )
        base_risk = min(base_risk, 1.0)   # cap at 1

        # ── 5. CargoValueAttractiveness ───────────────────────
        # Scales logarithmically: higher cargo = more attractive to gankers
        if inp.cargo_value > 0:
            cargo_attract = min(math.log10(inp.cargo_value / 100_000 + 1) * 0.3, 0.5)
        else:
            cargo_attract = 0.0

        # ── 6. TimeOfDayRiskFactor ────────────────────────────
        tod_factor = time_of_day_factor(inp.current_time)

        # ── 7. MountEscapeFactor ──────────────────────────────
        mount_escape = MOUNT_ESCAPE_FACTORS.get(inp.mount_tier, 0.10)

        # ── 8. AdjustedRisk ───────────────────────────────────
        adjusted_risk = (
            base_risk
            * (1.0 + cargo_attract)
            * tod_factor
            * (1.0 - mount_escape)
        )
        adjusted_risk = min(adjusted_risk, 1.0)

        # ── 9. ExpectedLoss ───────────────────────────────────
        expected_loss = int(adjusted_risk * inp.cargo_value)

        # ── 10. RiskAdjustedProfit ────────────────────────────
        risk_adj_profit = inp.raw_profit - expected_loss

        # ── 11. RouteScore ────────────────────────────────────
        if inp.base_travel_mins > 0 and risk_adj_profit > 0:
            route_score = (risk_adj_profit / inp.base_travel_mins) * inp.liquidity_factor
        else:
            route_score = 0.0

        # ── 12. Risk label ────────────────────────────────────
        risk_label = self._label(adjusted_risk)

        return RouteRiskResult(
            origin_city=inp.origin_city,
            dest_city=inp.dest_city,
            zone_type=inp.zone_type,
            zone_risk_weight=round(zone_risk, 4),
            chokepoint_density=round(chokepoint_density, 4),
            kill_activity_score=round(inp.kill_activity_score, 4),
            reddit_sentiment_score=round(inp.reddit_sentiment_score, 4),
            base_risk=round(base_risk, 4),
            cargo_attractiveness=round(cargo_attract, 4),
            time_of_day_factor=round(tod_factor, 4),
            mount_escape_factor=round(mount_escape, 4),
            adjusted_risk=round(adjusted_risk, 4),
            expected_loss=expected_loss,
            raw_profit=inp.raw_profit,
            risk_adj_profit=risk_adj_profit,
            travel_time_mins=inp.base_travel_mins,
            liquidity_factor=round(inp.liquidity_factor, 4),
            route_score=round(route_score, 2),
            is_allowed=is_allowed,
            risk_label=risk_label,
        )

    def rank_routes(
        self,
        routes: List[RouteRiskInput],
    ) -> List[RouteRiskResult]:
        """Score all routes, filter by PvP tolerance, rank by RouteScore desc."""
        results = [self.score_route(r) for r in routes]
        allowed = [r for r in results if r.is_allowed]
        return sorted(allowed, key=lambda r: r.route_score, reverse=True)

    # ── Helpers ───────────────────────────────────────────────

    @staticmethod
    def _zone_allowed(zone_type: str, pvp_tolerance: str) -> bool:
        rules = {
            "blue_yellow":   {"blue", "yellow"},
            "red_allowed":   {"blue", "yellow", "red"},
            "black_capable": {"blue", "yellow", "red", "black", "roads"},
        }
        return zone_type in rules.get(pvp_tolerance, set())

    @staticmethod
    def _label(risk: float) -> str:
        if risk < 0.10:
            return "LOW"
        if risk < 0.30:
            return "MEDIUM"
        if risk < 0.55:
            return "HIGH"
        return "EXTREME"

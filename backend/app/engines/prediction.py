"""
Prediction Engine
==================
Combines:
  - Moving averages (MA7, MA30)
  - Volume momentum
  - PatchImpactWeight
  - SentimentMultiplier
  - LiquidityScore

Returns:
  - 7-day forecast price
  - 30-day forecast price
  - Confidence %
  - Direction (bullish / bearish / neutral)
  - Exit timing recommendation
"""

from __future__ import annotations
import math
from dataclasses import dataclass
from typing import List, Optional, Tuple
import statistics


@dataclass
class OHLCV:
    """Single hourly candle."""
    hour:         int          # Unix timestamp (or ordinal)
    open_price:   int
    high_price:   int
    low_price:    int
    close_price:  int
    avg_price:    int
    item_count:   int


@dataclass
class PredictionOutput:
    horizon_days:    int
    predicted_price: int
    current_price:   int
    direction:       str       # bullish | bearish | neutral
    confidence_pct:  float
    exit_timing:     str
    ma7:             Optional[int]
    ma30:            Optional[int]
    volume_momentum: float
    patch_weight:    float
    sentiment_mult:  float
    liquidity_score: float


class PredictionEngine:
    """
    Deterministic, numpy-free forecast using moving averages
    and multiplicative factor composition.
    """

    def predict(
        self,
        history: List[OHLCV],           # at least 168 hourly candles for 7d MA
        patch_weight: float = 1.0,       # from PatchImpactEngine
        sentiment_mult: float = 1.0,     # from RedditSentimentService
        liquidity_score: float = 1.0,    # 0-2 normalised
        horizons: List[int] = None,
    ) -> List[PredictionOutput]:
        if horizons is None:
            horizons = [7, 30]

        if not history:
            return []

        current_price = history[-1].close_price
        prices        = [h.avg_price for h in history]
        volumes       = [h.item_count for h in history]

        # ── Moving averages ───────────────────────────────────
        ma7  = self._ma(prices, 7 * 24)   # 7d in hours
        ma30 = self._ma(prices, 30 * 24)

        # ── Volume momentum ───────────────────────────────────
        vol_momentum = self._volume_momentum(volumes)

        # ── Trend slope (linear regression on last 72 candles) ─
        slope, r2 = self._linear_slope(prices[-72:])

        results = []
        for horizon_days in horizons:
            forecast, confidence = self._forecast(
                current_price=current_price,
                ma7=ma7,
                ma30=ma30,
                slope=slope,
                r2=r2,
                vol_momentum=vol_momentum,
                patch_weight=patch_weight,
                sentiment_mult=sentiment_mult,
                liquidity_score=liquidity_score,
                horizon_days=horizon_days,
            )

            direction = self._direction(current_price, forecast)
            exit_timing = self._exit_timing(direction, confidence, horizon_days)

            results.append(PredictionOutput(
                horizon_days=horizon_days,
                predicted_price=max(0, int(forecast)),
                current_price=current_price,
                direction=direction,
                confidence_pct=round(confidence * 100, 1),
                exit_timing=exit_timing,
                ma7=int(ma7) if ma7 else None,
                ma30=int(ma30) if ma30 else None,
                volume_momentum=round(vol_momentum, 4),
                patch_weight=round(patch_weight, 4),
                sentiment_mult=round(sentiment_mult, 4),
                liquidity_score=round(liquidity_score, 4),
            ))

        return results

    # ─────────────────────────────────────────────────────────
    # Forecast core
    # ─────────────────────────────────────────────────────────

    def _forecast(
        self,
        current_price: int,
        ma7: Optional[float],
        ma30: Optional[float],
        slope: float,
        r2: float,
        vol_momentum: float,
        patch_weight: float,
        sentiment_mult: float,
        liquidity_score: float,
        horizon_days: int,
    ) -> Tuple[float, float]:
        """
        Step 1: MA-based anchor
          If price > MA7 > MA30 → bullish baseline
          Otherwise → apply MA30 as gravity

        Step 2: Project slope * horizon

        Step 3: Apply multiplicative factors:
          forecast *= patch_weight * sentiment_mult * (1 + vol_momentum * 0.15)
        """
        # Anchor
        if ma7 and ma30:
            if current_price > ma7 > ma30:
                anchor = current_price * 1.01    # mild bullish bias
            elif current_price < ma7 < ma30:
                anchor = current_price * 0.99    # mild bearish
            else:
                anchor = (current_price + (ma7 or current_price)) / 2
        else:
            anchor = float(current_price)

        # Trend projection: slope is per-candle (1h), project horizon_days * 24h
        trend_delta = slope * horizon_days * 24
        # Dampen for longer horizons (mean reversion pressure)
        if horizon_days > 7:
            trend_delta *= 0.5

        base_forecast = anchor + trend_delta

        # Multiplicative factor composition
        forecast = (
            base_forecast
            * patch_weight
            * self._sentiment_to_multiplier(sentiment_mult)
            * (1.0 + vol_momentum * 0.15)
        )

        # Confidence degrades with horizon and data quality
        base_conf = min(r2, 0.90)
        horizon_decay = math.exp(-0.015 * horizon_days)
        liquidity_boost = min(liquidity_score / 2.0, 0.15)
        confidence = base_conf * horizon_decay + liquidity_boost
        confidence = min(max(confidence, 0.20), 0.90)

        return forecast, confidence

    # ─────────────────────────────────────────────────────────
    # Helpers
    # ─────────────────────────────────────────────────────────

    @staticmethod
    def _ma(prices: List[int], window: int) -> Optional[float]:
        if len(prices) < window:
            window = len(prices)
        if window == 0:
            return None
        return statistics.mean(prices[-window:])

    @staticmethod
    def _volume_momentum(volumes: List[int]) -> float:
        """Ratio of recent 24h volume to prior 24h volume, centred at 0."""
        if len(volumes) < 48:
            return 0.0
        recent = sum(volumes[-24:])
        prior  = sum(volumes[-48:-24])
        if prior == 0:
            return 0.0
        return (recent / prior) - 1.0

    @staticmethod
    def _linear_slope(prices: List[int]) -> Tuple[float, float]:
        """Returns (slope per candle, R²)."""
        n = len(prices)
        if n < 2:
            return 0.0, 0.0
        xs = list(range(n))
        mean_x = sum(xs) / n
        mean_y = sum(prices) / n
        ss_xx = sum((x - mean_x) ** 2 for x in xs)
        ss_xy = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, prices))
        if ss_xx == 0:
            return 0.0, 0.0
        slope = ss_xy / ss_xx
        ss_yy = sum((y - mean_y) ** 2 for y in prices)
        r2 = (ss_xy ** 2) / (ss_xx * ss_yy) if ss_yy > 0 else 0.0
        return slope, min(r2, 1.0)

    @staticmethod
    def _direction(current: int, forecast: float) -> str:
        pct_change = (forecast - current) / current if current > 0 else 0
        if pct_change > 0.03:
            return "bullish"
        if pct_change < -0.03:
            return "bearish"
        return "neutral"

    @staticmethod
    def _sentiment_to_multiplier(sentiment_mult: float) -> float:
        """sentiment_mult is 0-2; 1.0 = neutral. Map to price multiplier."""
        # -0.5 to +0.1 price effect
        return 0.95 + (sentiment_mult - 1.0) * 0.05

    @staticmethod
    def _exit_timing(direction: str, confidence: float, horizon_days: int) -> str:
        if direction == "bullish":
            if confidence > 0.70:
                return f"Hold through day {horizon_days}; exit on first down-volume day"
            return f"Partial exit at day {horizon_days // 2}; trail remainder"
        if direction == "bearish":
            if confidence > 0.70:
                return "Exit immediately; re-enter after price stabilises"
            return f"Reduce position 50% now; monitor for reversal at day {horizon_days // 3}"
        return "Hold; re-evaluate in 48h"

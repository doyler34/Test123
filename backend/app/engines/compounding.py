"""
Silver Growth Compounding Engine
=================================
Implements the formula:

  Capital_next = (Capital_current + Capital_current * ROI)
               - (Capital_current * LossProbability)
             = Capital_current * (1 + ROI - LossProbability)

Stages:
  Starter  < 1M       → focus on flipping T4-T5
  Mid      1M – 20M   → expand to crafting + transport
  Endgame  > 20M      → multi-city + bulk resource play

At each threshold crossing the engine recalculates:
  - Best available ROI for that capital level
  - Updated strategy mix
  - New loss probability (lower at higher tiers due to better gear)
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import List, Dict, Tuple, Optional
import math

# ─────────────────────────────────────────────────────────────
# Stage definitions
# ─────────────────────────────────────────────────────────────

STAGES: List[Tuple[str, int, int]] = [
    ("starter",  0,          999_999),
    ("mid",      1_000_000,  19_999_999),
    ("endgame",  20_000_000, 10**15),
]

# Per-stage default parameters (daily ROI range, loss probability)
STAGE_PARAMS: Dict[str, Dict] = {
    "starter": {
        "daily_roi_range":   (0.04, 0.08),   # 4-8% possible per trade cycle
        "loss_probability":  0.025,
        "best_strategy":     "flipper",
        "description":       "Starter (<1M): Focus T4-T5 flipping. High-velocity small items.",
        "scaling_advice":    "Target 100k+ profit/day. Reinvest 100% until 1M.",
    },
    "mid": {
        "daily_roi_range":   (0.03, 0.06),   # compresses as capital scales
        "loss_probability":  0.018,
        "best_strategy":     "hybrid",
        "description":       "Mid (1M-20M): Combine crafting with transport. Stack city bonuses.",
        "scaling_advice":    "Split 40% flip / 30% craft / 30% transport.",
    },
    "endgame": {
        "daily_roi_range":   (0.015, 0.035),  # volume play, smaller % bigger numbers
        "loss_probability":  0.010,
        "best_strategy":     "transporter",
        "description":       "Endgame (>20M): Bulk resource arbitrage. Black market seeding.",
        "scaling_advice":    "Diversify across 3+ cities. Automate resupply chains.",
    },
}


def get_stage(capital: int) -> Tuple[str, Dict]:
    for name, lo, hi in STAGES:
        if lo <= capital <= hi:
            return name, STAGE_PARAMS[name]
    return "endgame", STAGE_PARAMS["endgame"]


@dataclass
class DaySnapshot:
    day:             int
    capital:         int
    cumulative_roi:  float
    stage:           str
    strategy:        str
    notes:           Optional[str] = None


@dataclass
class SimulationResult:
    initial_capital:      int
    final_capital:        int
    simulation_days:      int
    total_roi_pct:        float
    compounding_eff_pct:  float          # actual vs theoretical simple interest
    best_scaling_phase:   str
    risk_of_stagnation:   float          # probability of ending < starting
    stage_transitions:    List[Dict]
    days:                 List[DaySnapshot]


@dataclass
class StrategyMix:
    flip:      float = 0.40
    craft:     float = 0.30
    transport: float = 0.30

    def blended_roi(self, stage: str) -> float:
        """Weighted blend of strategy ROIs for the given stage."""
        params = STAGE_PARAMS[stage]
        lo, hi = params["daily_roi_range"]
        mid = (lo + hi) / 2
        # strategies have varying efficiency
        multipliers = {"flip": 1.0, "craft": 0.85, "transport": 0.75}
        return (
            self.flip      * mid * multipliers["flip"]
            + self.craft   * mid * multipliers["craft"]
            + self.transport * mid * multipliers["transport"]
        )

    def name(self) -> str:
        dominant = max(
            [("flip", self.flip), ("craft", self.craft), ("transport", self.transport)],
            key=lambda x: x[1],
        )
        return dominant[0]


class CompoundingEngine:

    def simulate(
        self,
        initial_capital: int,
        simulation_days: int,
        daily_roi_pct: Optional[float] = None,
        loss_probability: Optional[float] = None,
        strategy_mix: Optional[StrategyMix] = None,
    ) -> SimulationResult:
        """
        Run full compound simulation.
        If daily_roi_pct / loss_probability are None they are derived
        from the current stage parameters.
        """
        mix = strategy_mix or StrategyMix()
        capital = float(initial_capital)
        days: List[DaySnapshot] = []
        transitions: List[Dict] = []
        prev_stage, _ = get_stage(int(capital))

        for day in range(1, simulation_days + 1):
            stage_name, stage_params = get_stage(int(capital))

            # ── Recompute on stage crossing ───────────────────
            if stage_name != prev_stage:
                transitions.append({
                    "day": day,
                    "from_stage": prev_stage,
                    "to_stage": stage_name,
                    "capital": int(capital),
                })
                prev_stage = stage_name

            # ── Daily ROI ─────────────────────────────────────
            roi = daily_roi_pct if daily_roi_pct is not None else mix.blended_roi(stage_name)
            loss_prob = loss_probability if loss_probability is not None else stage_params["loss_probability"]

            # ── Core formula ──────────────────────────────────
            # Capital_next = Capital_current * (1 + ROI - LossProbability)
            capital = capital * (1.0 + roi - loss_prob)
            capital = max(capital, 0)

            # ── Stagnation note ───────────────────────────────
            notes = None
            if roi - loss_prob <= 0.005:
                notes = "WARNING: ROI barely covers losses — consider switching strategy"

            days.append(DaySnapshot(
                day=day,
                capital=int(capital),
                cumulative_roi=round((capital / initial_capital - 1) * 100, 2),
                stage=stage_name,
                strategy=mix.name(),
                notes=notes,
            ))

        # ── Summary stats ─────────────────────────────────────
        total_roi_pct     = (capital / initial_capital - 1) * 100 if initial_capital > 0 else 0
        simple_interest   = initial_capital * (1 + (daily_roi_pct or 0.04)) * simulation_days
        compounding_eff   = (capital / simple_interest * 100) if simple_interest > 0 else 0

        # Risk of stagnation: P(daily net ≤ 0) per day, compounded
        net_rate         = (daily_roi_pct or 0.04) - (loss_probability or 0.02)
        risk_of_stagnation = max(0.0, min(1.0, 1 - (net_rate / 0.04) ** 0.5)) if net_rate < 0.01 else 0.05

        best_phase = self._best_scaling_phase(days)

        return SimulationResult(
            initial_capital=initial_capital,
            final_capital=int(capital),
            simulation_days=simulation_days,
            total_roi_pct=round(total_roi_pct, 2),
            compounding_eff_pct=round(compounding_eff, 2),
            best_scaling_phase=best_phase,
            risk_of_stagnation=round(risk_of_stagnation, 4),
            stage_transitions=transitions,
            days=days,
        )

    def project_targets(self, capital: int, target: int, daily_roi: float, loss_prob: float) -> int:
        """How many days to reach target capital?"""
        net = daily_roi - loss_prob
        if net <= 0:
            return -1
        return math.ceil(math.log(target / capital) / math.log(1 + net))

    def _best_scaling_phase(self, days: List[DaySnapshot]) -> str:
        """Find stage with highest average daily capital growth rate."""
        stage_growth: Dict[str, List[float]] = {}
        for i in range(1, len(days)):
            s = days[i].stage
            growth = (days[i].capital - days[i - 1].capital) / max(days[i - 1].capital, 1)
            stage_growth.setdefault(s, []).append(growth)

        if not stage_growth:
            return "starter"

        best = max(stage_growth.items(), key=lambda kv: sum(kv[1]) / len(kv[1]))
        return best[0]

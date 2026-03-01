from pydantic import BaseModel, Field
from typing import List, Dict, Optional


class StrategyMix(BaseModel):
    flip:      float = Field(ge=0, le=1, default=0.4)
    craft:     float = Field(ge=0, le=1, default=0.3)
    transport: float = Field(ge=0, le=1, default=0.3)

    def validate_sum(self) -> bool:
        return abs(self.flip + self.craft + self.transport - 1.0) < 0.01


class SimulationRequest(BaseModel):
    initial_capital:  int = Field(ge=0)
    simulation_days:  int = Field(ge=1, le=365, default=90)
    daily_roi_pct:    float = Field(ge=0, le=1, default=0.05)
    loss_probability: float = Field(ge=0, le=1, default=0.02)
    strategy_mix:     StrategyMix = StrategyMix()
    session_token:    Optional[str] = None


class DayResult(BaseModel):
    day:            int
    capital:        int
    cumulative_roi: float
    stage:          str
    strategy:       str
    notes:          Optional[str] = None


class SimulationResult(BaseModel):
    simulation_id:        int
    initial_capital:      int
    final_capital:        int
    simulation_days:      int
    total_roi_pct:        float
    compounding_eff_pct:  float
    best_scaling_phase:   str
    risk_of_stagnation:   float
    stage_transitions:    List[Dict]
    days:                 List[DayResult]
    growth_curve_summary: Dict

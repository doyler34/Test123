"""
Capital Growth Simulation API
==============================
POST /simulation/run          — run compounding simulation
GET  /simulation/targets      — days-to-target calculator
"""

from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from ..database import get_db
from ..models import UserProfile, GrowthSimulation, GrowthSimulationDay
from ..engines.compounding import CompoundingEngine, StrategyMix
from ..schemas.simulation import SimulationRequest, SimulationResult, DayResult

router = APIRouter(prefix="/simulation", tags=["Simulation"])
_engine = CompoundingEngine()


async def _require_profile(token: str, db: AsyncSession) -> UserProfile:
    result = await db.execute(
        select(UserProfile).where(UserProfile.session_token == token)
    )
    p = result.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p


@router.post("/run", response_model=SimulationResult)
async def run_simulation(
    body: SimulationRequest,
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _require_profile(x_session_token, db)

    mix = StrategyMix(
        flip=body.strategy_mix.flip,
        craft=body.strategy_mix.craft,
        transport=body.strategy_mix.transport,
    )

    sim = _engine.simulate(
        initial_capital=body.initial_capital or profile.available_silver,
        simulation_days=body.simulation_days,
        daily_roi_pct=body.daily_roi_pct,
        loss_probability=body.loss_probability,
        strategy_mix=mix,
    )

    # Persist to DB
    db_sim = GrowthSimulation(
        session_token=profile.session_token,
        initial_capital=sim.initial_capital,
        strategy_mix=body.strategy_mix.model_dump(),
        simulation_days=sim.simulation_days,
        daily_roi_pct=body.daily_roi_pct,
        loss_probability=body.loss_probability,
    )
    db.add(db_sim)
    await db.flush()

    for day in sim.days:
        db.add(GrowthSimulationDay(
            simulation_id=db_sim.id,
            day_number=day.day,
            capital=day.capital,
            cumulative_roi=day.cumulative_roi,
            stage=day.stage,
            strategy=day.strategy,
            notes=day.notes,
        ))

    await db.commit()

    # Build response
    return SimulationResult(
        simulation_id=db_sim.id,
        initial_capital=sim.initial_capital,
        final_capital=sim.final_capital,
        simulation_days=sim.simulation_days,
        total_roi_pct=sim.total_roi_pct,
        compounding_eff_pct=sim.compounding_eff_pct,
        best_scaling_phase=sim.best_scaling_phase,
        risk_of_stagnation=sim.risk_of_stagnation,
        stage_transitions=sim.stage_transitions,
        days=[
            DayResult(
                day=d.day,
                capital=d.capital,
                cumulative_roi=d.cumulative_roi,
                stage=d.stage,
                strategy=d.strategy,
                notes=d.notes,
            )
            for d in sim.days
        ],
        growth_curve_summary={
            "day_1":    sim.days[0].capital  if sim.days else 0,
            "day_7":    sim.days[6].capital  if len(sim.days) > 6  else 0,
            "day_30":   sim.days[29].capital if len(sim.days) > 29 else 0,
            "day_60":   sim.days[59].capital if len(sim.days) > 59 else 0,
            "day_90":   sim.days[89].capital if len(sim.days) > 89 else 0,
            "peak_growth_day": max(
                range(1, len(sim.days)),
                key=lambda i: sim.days[i].capital - sim.days[i - 1].capital,
                default=1,
            ) if len(sim.days) > 1 else 1,
        },
    )


@router.get("/targets")
async def get_targets(
    target_silver: int = Query(ge=1),
    daily_roi:     float = Query(default=0.05, ge=0.001, le=1.0),
    loss_prob:     float = Query(default=0.02, ge=0, le=1.0),
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    profile = await _require_profile(x_session_token, db)
    days = _engine.project_targets(
        capital=profile.available_silver,
        target=target_silver,
        daily_roi=daily_roi,
        loss_prob=loss_prob,
    )
    return {
        "current_silver": profile.available_silver,
        "target_silver":  target_silver,
        "daily_roi_pct":  daily_roi * 100,
        "loss_prob_pct":  loss_prob * 100,
        "days_to_target": days,
        "weeks":          round(days / 7, 1) if days > 0 else None,
    }

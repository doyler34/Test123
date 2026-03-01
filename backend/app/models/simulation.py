from sqlalchemy import Column, String, Integer, BigInteger, SmallInteger, Numeric, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
from ..database import Base


class GrowthSimulation(Base):
    __tablename__ = "growth_simulations"

    id               = Column(Integer, primary_key=True, autoincrement=True)
    session_token    = Column(String, nullable=False)
    initial_capital  = Column(BigInteger, nullable=False)
    strategy_mix     = Column(JSONB, nullable=False)
    simulation_days  = Column(SmallInteger, nullable=False, default=90)
    daily_roi_pct    = Column(Numeric(6, 4), nullable=False)
    loss_probability = Column(Numeric(5, 4), nullable=False)
    created_at       = Column(TIMESTAMP(timezone=True), server_default=func.now())

    days = relationship("GrowthSimulationDay", back_populates="simulation")


class GrowthSimulationDay(Base):
    __tablename__ = "growth_simulation_days"

    id            = Column(BigInteger, primary_key=True, autoincrement=True)
    simulation_id = Column(Integer, nullable=False)
    day_number    = Column(SmallInteger, nullable=False)
    capital       = Column(BigInteger, nullable=False)
    cumulative_roi = Column(Numeric(8, 4), nullable=False)
    stage         = Column(String, nullable=False)
    strategy      = Column(String, nullable=False)
    notes         = Column(Text)

    simulation = relationship("GrowthSimulation", back_populates="days")

from sqlalchemy import Column, String, Integer, SmallInteger, BigInteger, Numeric, Boolean, Enum, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB, ARRAY
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
from ..database import Base


class TradeRoute(Base):
    __tablename__ = "trade_routes"

    id                = Column(Integer, primary_key=True, autoincrement=True)
    origin_city       = Column(String, nullable=False)
    dest_city         = Column(String, nullable=False)
    zone_type         = Column(
        Enum("blue", "yellow", "red", "black", "roads", name="zone_type"),
        nullable=False, default="yellow",
    )
    base_travel_mins  = Column(Integer, nullable=False, default=15)
    chokepoint_count  = Column(Integer, nullable=False, default=0)
    is_road_of_avalon = Column(Boolean, nullable=False, default=False)
    distance_km       = Column(Numeric(6, 2), nullable=False, default=0)

    risk_scores   = relationship("RouteRiskScore", back_populates="route")
    opportunities = relationship("MarketOpportunity", back_populates="route")


class RouteRiskScore(Base):
    __tablename__ = "route_risk_scores"

    id                     = Column(Integer, primary_key=True, autoincrement=True)
    route_id               = Column(Integer, ForeignKey("trade_routes.id"), nullable=False)
    zone_risk_weight       = Column(Numeric(5, 4), nullable=False, default=0)
    chokepoint_density     = Column(Numeric(5, 4), nullable=False, default=0)
    kill_activity_score    = Column(Numeric(5, 4), nullable=False, default=0)
    reddit_sentiment_score = Column(Numeric(5, 4), nullable=False, default=0)
    base_risk              = Column(Numeric(5, 4), nullable=False, default=0)
    adjusted_risk          = Column(Numeric(5, 4), nullable=False, default=0)
    time_of_day_factor     = Column(Numeric(5, 4), nullable=False, default=1)
    mount_escape_factor    = Column(Numeric(5, 4), nullable=False, default=0)
    liquidity_factor       = Column(Numeric(5, 4), nullable=False, default=1)
    computed_at            = Column(TIMESTAMP(timezone=True), server_default=func.now())
    valid_until            = Column(TIMESTAMP(timezone=True))

    route = relationship("TradeRoute", back_populates="risk_scores")


class KillEvent(Base):
    __tablename__ = "kill_events"

    id             = Column(BigInteger, primary_key=True, autoincrement=True)
    killboard_id   = Column(String, nullable=False, unique=True)
    zone_name      = Column(String, nullable=False)
    zone_type      = Column(
        Enum("blue", "yellow", "red", "black", "roads", name="zone_type"),
        nullable=False, default="red",
    )
    victim_tier    = Column(SmallInteger)
    cargo_value    = Column(BigInteger, nullable=False, default=0)
    attacker_count = Column(SmallInteger, nullable=False, default=1)
    event_time     = Column(TIMESTAMP(timezone=True), nullable=False)
    coords_x       = Column(Numeric(8, 4))
    coords_y       = Column(Numeric(8, 4))
    raw_data       = Column(JSONB)

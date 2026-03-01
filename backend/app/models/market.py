from sqlalchemy import (
    Column, String, Integer, BigInteger, SmallInteger, Numeric, Text,
    ForeignKey, Enum, Boolean,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
from ..database import Base


class MarketPrice(Base):
    __tablename__ = "market_prices"
    __table_args__ = {"postgresql_partition_by": "RANGE (timestamp)"}

    id            = Column(BigInteger, primary_key=True, autoincrement=True)
    item_id       = Column(Integer, ForeignKey("items.id"), nullable=False)
    city          = Column(String, nullable=False)
    quality       = Column(SmallInteger, nullable=False, default=1)
    sell_price_min = Column(BigInteger, nullable=False, default=0)
    sell_price_max = Column(BigInteger, nullable=False, default=0)
    buy_price_min  = Column(BigInteger, nullable=False, default=0)
    buy_price_max  = Column(BigInteger, nullable=False, default=0)
    sell_volume   = Column(Integer, nullable=False, default=0)
    buy_volume    = Column(Integer, nullable=False, default=0)
    timestamp     = Column(TIMESTAMP(timezone=True), primary_key=True, server_default=func.now())

    item = relationship("Item", back_populates="prices")


class PriceHistory(Base):
    __tablename__ = "price_history"

    id            = Column(BigInteger, primary_key=True, autoincrement=True)
    item_id       = Column(Integer, ForeignKey("items.id"), nullable=False)
    city          = Column(String, nullable=False)
    quality       = Column(SmallInteger, nullable=False, default=1)
    hour_bucket   = Column(TIMESTAMP(timezone=True), nullable=False)
    open_price    = Column(BigInteger, nullable=False)
    high_price    = Column(BigInteger, nullable=False)
    low_price     = Column(BigInteger, nullable=False)
    close_price   = Column(BigInteger, nullable=False)
    avg_price     = Column(BigInteger, nullable=False)
    item_count    = Column(Integer, nullable=False, default=0)

    item = relationship("Item")


class MarketOpportunity(Base):
    __tablename__ = "market_opportunities"

    id                   = Column(Integer, primary_key=True, autoincrement=True)
    item_id              = Column(Integer, ForeignKey("items.id"), nullable=False)
    origin_city          = Column(String, nullable=False)
    dest_city            = Column(String, nullable=False)
    route_id             = Column(Integer, ForeignKey("trade_routes.id"))
    strategy             = Column(String, nullable=False)
    buy_price            = Column(BigInteger, nullable=False)
    sell_price           = Column(BigInteger, nullable=False)
    raw_profit           = Column(BigInteger, nullable=False)
    crafting_cost        = Column(BigInteger)
    spread_pct           = Column(Numeric(7, 4), nullable=False, default=0)
    volume_velocity      = Column(Numeric(10, 2), nullable=False, default=0)
    liquidity_score      = Column(Numeric(5, 4), nullable=False, default=0)
    risk_adj_roi         = Column(Numeric(7, 4), nullable=False, default=0)
    route_score          = Column(Numeric(12, 4), nullable=False, default=0)
    required_capital     = Column(BigInteger, nullable=False, default=0)
    suggested_quantity   = Column(Integer, nullable=False, default=1)
    turnover_hours       = Column(Numeric(6, 2), nullable=False, default=24)
    scaling_limit_silver = Column(BigInteger, nullable=False, default=0)
    exit_trigger         = Column(Text)
    computed_at          = Column(TIMESTAMP(timezone=True), server_default=func.now())
    valid_until          = Column(TIMESTAMP(timezone=True))

    item  = relationship("Item")
    route = relationship("TradeRoute")


class PricePrediction(Base):
    __tablename__ = "price_predictions"

    id              = Column(Integer, primary_key=True, autoincrement=True)
    item_id         = Column(Integer, ForeignKey("items.id"), nullable=False)
    city            = Column(String, nullable=False)
    predicted_at    = Column(TIMESTAMP(timezone=True), server_default=func.now())
    horizon_days    = Column(SmallInteger, nullable=False)
    predicted_price = Column(BigInteger, nullable=False)
    current_price   = Column(BigInteger, nullable=False)
    direction       = Column(
        Enum("bullish", "bearish", "neutral", name="prediction_dir"),
        nullable=False,
    )
    confidence_pct  = Column(Numeric(5, 2), nullable=False, default=50)
    exit_timing     = Column(Text)
    ma7             = Column(BigInteger)
    ma30            = Column(BigInteger)
    volume_momentum = Column(Numeric(8, 4))
    patch_weight    = Column(Numeric(5, 4), nullable=False, default=1.0)
    sentiment_mult  = Column(Numeric(5, 4), nullable=False, default=1.0)
    liquidity_score = Column(Numeric(5, 4), nullable=False, default=1.0)

    item = relationship("Item")

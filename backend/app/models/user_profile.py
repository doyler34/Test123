from sqlalchemy import Column, String, Integer, BigInteger, SmallInteger, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
import uuid
from ..database import Base


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_token    = Column(String, nullable=False, unique=True)
    available_silver = Column(BigInteger, nullable=False, default=0)
    gear_tier        = Column(SmallInteger, nullable=False, default=4)
    mount_tier       = Column(SmallInteger, nullable=False, default=4)
    carry_weight     = Column(Integer, nullable=False, default=27000)
    pvp_tolerance    = Column(
        Enum("blue_yellow", "red_allowed", "black_capable", name="pvp_tolerance"),
        nullable=False, default="blue_yellow",
    )
    home_city        = Column(String, nullable=False, default="Caerleon")
    playstyle        = Column(
        Enum("flipper", "crafter", "transporter", "hybrid", name="playstyle"),
        nullable=False, default="hybrid",
    )
    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())
    updated_at = Column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now())

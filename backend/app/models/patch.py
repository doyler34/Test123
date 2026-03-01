from sqlalchemy import Column, String, Integer, Numeric, Text, Boolean, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
from ..database import Base


class PatchNote(Base):
    __tablename__ = "patch_notes"

    id            = Column(Integer, primary_key=True, autoincrement=True)
    patch_version = Column(String, nullable=False)
    published_at  = Column(TIMESTAMP(timezone=True), nullable=False)
    fetched_at    = Column(TIMESTAMP(timezone=True), server_default=func.now())
    raw_text      = Column(Text, nullable=False)
    parsed        = Column(Boolean, nullable=False, default=False)

    impacts = relationship("PatchItemImpact", back_populates="patch")


class PatchItemImpact(Base):
    __tablename__ = "patch_item_impacts"

    id             = Column(Integer, primary_key=True, autoincrement=True)
    patch_id       = Column(Integer, ForeignKey("patch_notes.id", ondelete="CASCADE"), nullable=False)
    item_id        = Column(Integer, ForeignKey("items.id"))
    item_albion_id = Column(String)
    tag            = Column(
        Enum("buffed", "nerfed", "drop_rate_change", "crafting_change", "price_change", "neutral",
             name="patch_tag"),
        nullable=False,
    )
    description    = Column(Text, nullable=False)
    impact_weight  = Column(Numeric(5, 4), nullable=False, default=1.0)
    confidence     = Column(Numeric(5, 4), nullable=False, default=0.7)

    patch = relationship("PatchNote", back_populates="impacts")
    item  = relationship("Item")

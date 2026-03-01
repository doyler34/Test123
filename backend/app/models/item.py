from sqlalchemy import Column, String, Integer, SmallInteger, Boolean, Numeric, Text, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import TIMESTAMP
from ..database import Base


class Item(Base):
    __tablename__ = "items"

    id            = Column(Integer, primary_key=True, autoincrement=True)
    albion_id     = Column(String, nullable=False, unique=True)
    name          = Column(String, nullable=False)
    tier          = Column(SmallInteger, nullable=False, default=4)
    enchant_level = Column(SmallInteger, nullable=False, default=0)
    category      = Column(
        Enum("resource", "refined", "weapon", "armor", "food", "potion", "mount", "other",
             name="item_category"),
        nullable=False, default="resource",
    )
    subcategory   = Column(String)
    weight        = Column(Numeric(10, 2), nullable=False, default=0)
    stackable     = Column(Boolean, nullable=False, default=True)
    wiki_url      = Column(Text)
    icon_url      = Column(Text)
    updated_at    = Column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now())

    recipes     = relationship("CraftingRecipe", back_populates="output_item")
    prices      = relationship("MarketPrice", back_populates="item")


class CraftingRecipe(Base):
    __tablename__ = "crafting_recipes"

    id             = Column(Integer, primary_key=True, autoincrement=True)
    output_item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    output_qty     = Column(Integer, nullable=False, default=1)
    silver_cost    = Column(Integer, nullable=False, default=0)
    focus_cost     = Column(Integer, nullable=False, default=0)
    created_at     = Column(TIMESTAMP(timezone=True), server_default=func.now())

    output_item  = relationship("Item", back_populates="recipes")
    ingredients  = relationship("CraftingIngredient", back_populates="recipe")


class CraftingIngredient(Base):
    __tablename__ = "crafting_ingredients"

    id            = Column(Integer, primary_key=True, autoincrement=True)
    recipe_id     = Column(Integer, ForeignKey("crafting_recipes.id", ondelete="CASCADE"), nullable=False)
    ingredient_id = Column(Integer, ForeignKey("items.id"), nullable=False)
    quantity      = Column(Integer, nullable=False, default=1)
    is_returnable = Column(Boolean, nullable=False, default=True)

    recipe     = relationship("CraftingRecipe", back_populates="ingredients")
    ingredient = relationship("Item", foreign_keys=[ingredient_id])


class CityCraftingBonus(Base):
    __tablename__ = "city_crafting_bonuses"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    city        = Column(String, nullable=False)
    subcategory = Column(String, nullable=False)
    return_rate = Column(Numeric(5, 4), nullable=False, default=0.30)

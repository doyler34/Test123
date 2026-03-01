from pydantic import BaseModel, Field, UUID4
from typing import Optional
from datetime import datetime
from enum import Enum


class PvpTolerance(str, Enum):
    blue_yellow    = "blue_yellow"
    red_allowed    = "red_allowed"
    black_capable  = "black_capable"


class Playstyle(str, Enum):
    flipper     = "flipper"
    crafter     = "crafter"
    transporter = "transporter"
    hybrid      = "hybrid"


class UserProfileCreate(BaseModel):
    available_silver: int = Field(ge=0, description="Silver available to invest")
    gear_tier:        int = Field(ge=1, le=8, default=4)
    mount_tier:       int = Field(ge=1, le=8, default=4)
    carry_weight:     int = Field(ge=1000, default=27000, description="Max carry weight in kg")
    pvp_tolerance:    PvpTolerance = PvpTolerance.blue_yellow
    home_city:        str = Field(default="Caerleon")
    playstyle:        Playstyle = Playstyle.hybrid


class UserProfileUpdate(BaseModel):
    available_silver: Optional[int] = Field(None, ge=0)
    gear_tier:        Optional[int] = Field(None, ge=1, le=8)
    mount_tier:       Optional[int] = Field(None, ge=1, le=8)
    carry_weight:     Optional[int] = None
    pvp_tolerance:    Optional[PvpTolerance] = None
    home_city:        Optional[str] = None
    playstyle:        Optional[Playstyle] = None


class UserProfileRead(BaseModel):
    id:               UUID4
    session_token:    str
    available_silver: int
    gear_tier:        int
    mount_tier:       int
    carry_weight:     int
    pvp_tolerance:    PvpTolerance
    home_city:        str
    playstyle:        Playstyle
    created_at:       datetime
    updated_at:       datetime

    model_config = {"from_attributes": True}

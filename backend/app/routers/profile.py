from fastapi import APIRouter, Depends, HTTPException, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid

from ..database import get_db
from ..models import UserProfile
from ..schemas import UserProfileCreate, UserProfileRead, UserProfileUpdate

router = APIRouter(prefix="/profile", tags=["Profile"])


def _gen_token() -> str:
    return str(uuid.uuid4())


@router.post("", response_model=UserProfileRead, status_code=201)
async def create_profile(
    body: UserProfileCreate,
    db: AsyncSession = Depends(get_db),
):
    token = _gen_token()
    profile = UserProfile(
        session_token=token,
        **body.model_dump(),
    )
    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile


@router.get("", response_model=UserProfileRead)
async def get_profile(
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserProfile).where(UserProfile.session_token == x_session_token)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@router.patch("", response_model=UserProfileRead)
async def update_profile(
    body: UserProfileUpdate,
    x_session_token: str = Header(..., alias="X-Session-Token"),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserProfile).where(UserProfile.session_token == x_session_token)
    )
    profile = result.scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    for field, value in body.model_dump(exclude_none=True).items():
        setattr(profile, field, value)

    await db.commit()
    await db.refresh(profile)
    return profile

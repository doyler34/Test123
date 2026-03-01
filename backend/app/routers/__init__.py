from .profile import router as profile_router
from .routes import router as routes_router
from .market import router as market_router
from .crafting import router as crafting_router
from .simulation import router as simulation_router

__all__ = [
    "profile_router",
    "routes_router",
    "market_router",
    "crafting_router",
    "simulation_router",
]

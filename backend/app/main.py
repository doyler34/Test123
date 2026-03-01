"""
Albion Economic Engine — FastAPI Application Entry Point
"""

from contextlib import asynccontextmanager
import logging
import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from prometheus_fastapi_instrumentator import Instrumentator

from .config import get_settings
from .routers import (
    profile_router,
    routes_router,
    market_router,
    crafting_router,
    simulation_router,
)
from .services.cache_service import cache

settings = get_settings()

# ── Structured logging ────────────────────────────────────────
structlog.configure(
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
    logger_factory=structlog.PrintLoggerFactory(),
)
log = structlog.get_logger()

# ── Rate limiter ──────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address)


# ── Lifespan (startup / shutdown) ─────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Starting Albion Economic Engine", version="1.0.0")
    yield
    log.info("Shutting down")
    await cache.close()


# ── Application factory ───────────────────────────────────────
app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "Quantitative market intelligence platform for Albion Online. "
        "Real-time route risk, market opportunities, crafting profit, "
        "capital growth simulation, and patch impact analysis."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── Middleware ────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ── Prometheus metrics ────────────────────────────────────────
Instrumentator().instrument(app).expose(app)

# ── Routers ───────────────────────────────────────────────────
PREFIX = settings.API_PREFIX

app.include_router(profile_router,    prefix=PREFIX)
app.include_router(routes_router,     prefix=PREFIX)
app.include_router(market_router,     prefix=PREFIX)
app.include_router(crafting_router,   prefix=PREFIX)
app.include_router(simulation_router, prefix=PREFIX)


# ── Health check ──────────────────────────────────────────────
@app.get("/health", tags=["System"])
async def health():
    return {"status": "ok", "service": settings.APP_NAME}


# ── Global error handler ──────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    log.error("Unhandled exception", path=request.url.path, error=str(exc))
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})

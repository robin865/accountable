from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.config import CORS_ORIGINS
from backend.app.db import get_engine, init_db
from backend.app.routers import (
    activities,
    contacts,
    dashboard,
    deals,
    health,
    organizations,
    search,
)
from backend.app.seed import seed_if_empty
from backend.app.services.common import BusinessRuleError, NotFoundError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    engine = get_engine()
    init_db(engine)
    seed_if_empty(engine)
    yield


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable API", version="0.1.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(NotFoundError)
    async def not_found_handler(_request: Request, exc: NotFoundError) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(BusinessRuleError)
    async def business_rule_handler(
        _request: Request, exc: BusinessRuleError
    ) -> JSONResponse:
        return JSONResponse(status_code=400, content={"detail": str(exc)})

    @app.exception_handler(Exception)
    async def internal_error_handler(
        _request: Request, _exc: Exception
    ) -> JSONResponse:
        return JSONResponse(
            status_code=500, content={"detail": "Internal server error"}
        )

    app.include_router(health.router, prefix="/api")
    app.include_router(dashboard.router, prefix="/api")
    app.include_router(search.router, prefix="/api")
    app.include_router(organizations.router, prefix="/api")
    app.include_router(contacts.router, prefix="/api")
    app.include_router(deals.router, prefix="/api")
    app.include_router(activities.router, prefix="/api")

    return app


app = create_app()

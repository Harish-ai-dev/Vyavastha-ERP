"""
Nomo Engine — Central application bootstrapper, lifecycle harness, and unified error handler.
The application starts from here, executes through it, and handles all errors centrally.
"""
from typing import List, Optional, Callable
from contextlib import asynccontextmanager
from fastapi import FastAPI, APIRouter, Request, status, HTTPException
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .wall import wall, NomoWallMiddleware
from .auth import auth
import security

class NomoEngine:
    """Core runtime engine orchestrating application boot, security wall, and error handling."""

    @staticmethod
    def create_app(
        title: str = "Nomo Enterprise App",
        description: str = "Enterprise ERP Gateway powered by Nomo Framework",
        version: str = "2.0.0",
        custom_lifespan: Optional[Callable] = None,
    ) -> FastAPI:
        """
        Boots the FastAPI application from the framework.
        Pre-wires the security wall, error handlers, and lifecycle hooks.
        """
        @asynccontextmanager
        async def default_lifespan(app: FastAPI):
            print(f"[NOMO ENGINE] Booting runtime with Hardware Seal: {wall.seal_id}")
            import os
            if not os.environ.get("PYTEST_CURRENT_TEST") and os.environ.get("NOMO_ENV") != "test":
                try:
                    from database import create_db_and_tables
                    create_db_and_tables()
                except Exception as exc:
                    print(f"[NOMO ENGINE] DB initialization note: {exc}")
            if custom_lifespan:
                async with custom_lifespan(app):
                    yield
            else:
                yield
            print("[NOMO ENGINE] Runtime cleanly unmounted.")

        app = FastAPI(
            title=title,
            description=description,
            version=version,
            lifespan=default_lifespan,
        )

        # 1. Attach Nomo Full-Stack Layer Middleware (Layers 2–9)
        from .middleware import NomoFullStackMiddleware
        app.add_middleware(NomoFullStackMiddleware)

        # 1b. Attach Nomo Wall Security Shield (defense-in-depth, outermost Starlette layer)
        app.add_middleware(NomoWallMiddleware)

        # 2. Attach CORS
        app.add_middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

        # 3. Attach Request-ID Middleware & RFC 7807 Exception Handlers
        from api.middlewares.error_handler import register_error_handlers
        register_error_handlers(app)

        # 4. Global Exception Handlers (All errors handled through the framework)
        @app.exception_handler(HTTPException)
        async def http_exception_handler(request: Request, exc: HTTPException):
            return JSONResponse(
                status_code=exc.status_code,
                headers=exc.headers or {},
                content={
                    "ok": False,
                    "error": {
                        "code": f"HTTP_{exc.status_code}",
                        "message": exc.detail,
                        "status": exc.status_code,
                        "path": request.url.path,
                    }
                }
            )

        @app.exception_handler(Exception)
        async def generic_exception_handler(request: Request, exc: Exception):
            print(f"[NOMO ENGINE ERROR] {request.method} {request.url.path}: {exc}")
            return JSONResponse(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                content={
                    "ok": False,
                    "error": {
                        "code": "SERVER_ERROR",
                        "message": "An unexpected server error occurred.",
                        "status": 500,
                        "path": request.url.path,
                    }
                }
            )

        return app

engine = NomoEngine()

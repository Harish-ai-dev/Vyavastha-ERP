"""
Vedavakya ERP — FastAPI entry point.

URL structure:
  /api/v1/auth/*              — Public auth routes (login, register, reset-password)
  /api/v1/{username}/*        — Tenant-scoped feature routes (enforced by verify_tenant_access)
  /api/*                      — Legacy fallback (kept for 30-day backward compat)
"""

from fastapi import APIRouter, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path

import nomo
from routers import auth, backups, clients, dashboard, employees, products, quotes, settings, invoices, analytics, ai, database
from routers.template import router as template_router
from api.middlewares.error_handler import register_error_handlers
import security

# ── Application Bootstrapped from Nomo Framework ─────────────────────────────
# Automatically wired with Nomo Wall, Hardware Seal, and Global Error Handlers
app = nomo.create_app(
    title="Nomo Enterprise Server",
    description="Enterprise ERP Backend Gateway powered by Nomo Framework and Supabase PostgreSQL 18",
    version="2.0.0",
)
register_error_handlers(app)

# ── Nomo Direct DB Access Blocker (HTTP 403 on raw SQL endpoints) ─────────────
from nomo.db_gate import NomoDirectDatabaseAccessMiddleware
app.add_middleware(NomoDirectDatabaseAccessMiddleware)

# ── Nomo Layer 1 Transport Gateway (outermost ASGI wrapper) ──────────────────
# Applied AFTER app is fully assembled at the bottom of this file.
# See: app = NomoTransportGateway(app)  — at the end of this file.

from modules.tenants.router import router as tenants_router
from modules.parties.router import router as parties_router
from modules.inventory.router import router as inventory_router
from modules.accounting.router import (
    router as accounting_router,
    finance_router,
    cheques_router,
    gst_router,
    validation_router,
)
from modules.quotations.router import router as quotations_router
from modules.sales.router import (
    router as sales_router,
    sales_orders_router,
    delivery_notes_router,
    credit_notes_router,
    invoices_compat_router,
)
from modules.purchases.router import (
    router as purchases_router,
    supplier_quotations_router,
    purchase_receipts_router,
    debit_notes_router,
    scm_router,
)
from modules.hr.router import router as hr_router, attendance_router
from modules.crm.router import router as crm_router
from modules.assets.router import router as assets_router
from modules.rma.router import router as rma_router
from modules.tenders.router import router as tenders_router
from modules.manufacturing.router import router as jobs_router, manufacturing_router, projects_router
from modules.trust.router import router as trust_router, audit_router
from modules.migration.router import router as migration_router
from modules.nomo_ai.router import router as nomo_ai_router
from modules.documents.router import settings_print_router, vault_router

app.include_router(tenants_router)
app.include_router(parties_router)
app.include_router(inventory_router)
app.include_router(accounting_router)
app.include_router(finance_router)
app.include_router(cheques_router)
app.include_router(gst_router)
app.include_router(validation_router)
app.include_router(quotations_router)
app.include_router(sales_router)
app.include_router(sales_orders_router)
app.include_router(delivery_notes_router)
app.include_router(credit_notes_router)
app.include_router(invoices_compat_router)
app.include_router(purchases_router)
app.include_router(supplier_quotations_router)
app.include_router(purchase_receipts_router)
app.include_router(debit_notes_router)
app.include_router(scm_router)
app.include_router(hr_router)
app.include_router(attendance_router)
app.include_router(crm_router)
app.include_router(assets_router)
app.include_router(rma_router)
app.include_router(tenders_router)
app.include_router(jobs_router)
app.include_router(manufacturing_router)
app.include_router(projects_router)
app.include_router(trust_router)
app.include_router(audit_router)
app.include_router(migration_router)
app.include_router(nomo_ai_router)
app.include_router(settings_print_router)
app.include_router(vault_router)

@app.get("/health", tags=["Health"])
@app.get("/api/v1/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": "nomo-enterprise-server",
        "data_processing": "server-authoritative",
        "direct_db_access": "blocked",
        "mediation": "nomo-layers",
    }

@app.get("/nomo/status", tags=["Nomo Server"])
@app.get("/api/v1/nomo/status", tags=["Nomo Server"])
def nomo_server_status():
    """Returns server-authoritative status and active Nomo universal core engines."""
    from nomo import wall
    return {
        "server": "Nomo Enterprise Server",
        "status": "running",
        "hardware_seal": wall.seal_id,
        "rules": {
            "server_authoritative_compute": True,
            "direct_database_access": "BLOCKED",
            "row_level_security": "Enforced (app.tenant_id)",
            "ubiquitous_key": "item_id (ITM-00001)",
            "output_format": "storage/output/{company}/{type}/{client_name} {last4_digits}.pdf",
            "backup_strategy": "Dual-drive rolling 10 retention",
        },
        "engines": {
            "persistence": "UniversalPersistenceGateway",
            "sequence": "UniversalSequenceEngine",
            "vault": "UniversalDocumentVaultDispatcher",
            "tax": "UniversalIndianTaxEngine",
            "audit": "UniversalAuditCoordinator",
            "backup": "StartupBackupOrchestrator + SecondaryDriveMirrorService",
            "inventory": "HsnCodeValidator + BarcodeEngine + ScannerInputParser",
            "accounting": "IncrementalBalanceEngine + FuzzyBankReconciliationEngine",
        }
    }

@app.get("/nomo/metrics", tags=["Nomo Server"])
@app.get("/api/v1/nomo/metrics", tags=["Nomo Server"])
def nomo_server_metrics():
    """Returns live sub-millisecond per-layer latency metrics, throughput, and SLA compliance."""
    from nomo.layers.telemetry_service import nomo_telemetry
    return nomo_telemetry.get_snapshot()

from core.security import Principal, require_setup_completed

@app.get("/api/v1/business-protected", tags=["Business"])
def sample_business_route(principal: Principal = Depends(require_setup_completed)):
    """Sample business route protected by Hard Rule 2 (returns 428 if setup not completed)."""
    return {"status": "ok", "tenant_id": str(principal.tenant_id)}


from modules.tenants.schemas import MeResponse
from core.database import get_db
from core.security import get_current_principal
from nomo.db import Session

@app.get("/api/me", response_model=MeResponse, tags=["Tenants & Setup"])
def get_current_user_me_legacy(
    principal: Principal = Depends(get_current_principal),
    session: Session = Depends(get_db),
) -> MeResponse:
    from modules.tenants.services import TenantService
    return TenantService(session).get_me(principal)



# ── HTTP Response Compression ────────────────────────────────────────────────
from starlette.middleware.gzip import GZipMiddleware
app.add_middleware(GZipMiddleware, minimum_size=500)

# ── Auth routes: public, no tenant prefix ────────────────────────────────────
# /auth/login, /api/v1/auth/login, /api/auth/login, etc.
for auth_prefix in ("", "/api/v1", "/api"):
    ar = APIRouter(prefix=auth_prefix)
    ar.include_router(auth.router)
    app.include_router(ar)

# ── Feature routes: tenant-scoped under /api/v1/{username}/ ─────────────────
# Every request here passes through verify_tenant_access(), which enforces:
#   - Valid JWT required (R1 fix: no silent auto-login)
#   - Authenticated user must belong to the {username} tenant (R3 fix)
feature_routers = [
    backups.router,
    dashboard.router,
    clients.router,
    clients.customers_router,
    clients.vendors_router,
    products.router,
    products.items_router,
    quotes.router,
    invoices.router,
    settings.router,
    template_router,
    employees.router,
    analytics.router,
    ai.router,
    database.router,
]

tenant_v1 = APIRouter(
    prefix="/api/v1/{username}",
    dependencies=[Depends(security.verify_tenant_access)],
)
for r in feature_routers:
    tenant_v1.include_router(r)
app.include_router(tenant_v1)

# ── Legacy fallback: /api/v1/* and /api/* (no username) ─────────────────────
# Kept for backward compatibility. Deprecated — remove after migration complete.
# These still require a valid JWT via get_current_user on each individual endpoint.
for legacy_prefix in ("/api/v1", "/api"):
    legacy = APIRouter(prefix=legacy_prefix)
    for r in feature_routers:
        legacy.include_router(r)
    app.include_router(legacy)

# ── Static: uploads (logos, docs, signatures) ────────────────────────────────
uploads_dir = Path(__file__).parent / "uploads"
uploads_dir.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

# ── Static: Brand assets (logos, icons, favicons) ───────────────────────────
assets_dir = Path(__file__).parent / "assets"
assets_dir.mkdir(exist_ok=True)
app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
app.mount("/api/v1/assets", StaticFiles(directory=str(assets_dir)), name="api-assets")

@app.get("/api/v1/branding", tags=["Branding"])
@app.get("/api/branding", tags=["Branding"])
def get_branding_assets():
    """
    Returns live URLs, workspace name, and uploaded logo paths for centralized branding.
    Enables consistent dynamic branding across auth screens and the main app.
    """
    assets = {}
    for filename in ["logo.png", "logo-dark.png", "logo-light.png", "icon.png", "icon-dark.png", "icon-light.png", "favicon.ico"]:
        file_path = assets_dir / filename
        if file_path.is_file():
            mtime = int(file_path.stat().st_mtime)
            key = filename.replace(".", "_").replace("-", "_")
            assets[key] = f"/assets/{filename}?v={mtime}"

    brand_name = "Vyavastha"
    brand_badge = "ERP"
    company_logo = None
    try:
        from core.database import SessionLocal
        from models.company import Company
        from nomo.db import select
        with SessionLocal() as session:
            comp = session.exec(select(Company).order_by(Company.id.asc())).first()
            if comp:
                raw_name = (comp.name or "").strip()
                if raw_name and raw_name.lower() != "my company":
                    brand_name = raw_name
                    brand_badge = ""
                if comp.logo_path:
                    rel = comp.logo_path.lstrip("/")
                    rel_uploads = rel[8:] if rel.startswith("uploads/") else rel
                    disk_path = uploads_dir / rel_uploads
                    if disk_path.is_file():
                        company_logo = f"/api/uploads/{rel_uploads}?v={int(disk_path.stat().st_mtime)}"
    except Exception:
        pass

    return {
        "status": "ok",
        "brand_name": brand_name,
        "brand_badge": brand_badge,
        "company_logo": company_logo,
        "assets": assets,
        "default_logo": assets.get("logo_png", "/assets/logo.png"),
        "logo_dark": assets.get("logo_dark_png", "/assets/logo-dark.png"),
        "logo_light": assets.get("logo_light_png", "/assets/logo-light.png"),
        "icon": assets.get("icon_png", "/assets/icon.png"),
    }

# ── Static: PDF templates dir ────────────────────────────────────────────────
(Path(__file__).parent / "templates").mkdir(exist_ok=True)

# ── Serve compiled React frontend (production build) ─────────────────────────
FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="frontend-assets")

    @app.get("/")
    def serve_index():
        return FileResponse(str(FRONTEND_DIST / "index.html"))

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        """Serve static dist files or fall back to index.html for React Router paths."""
        if full_path.startswith(("api/", "uploads/", "docs", "openapi")):
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Not found")
        static_file = FRONTEND_DIST / full_path
        if static_file.exists() and static_file.is_file():
            return FileResponse(str(static_file))
        return FileResponse(str(FRONTEND_DIST / "index.html"))

else:
    @app.get("/")
    def root():
        return {
            "app": "Nomo Enterprise Server",
            "version": "2.0.0",
            "status": "running",
            "data_processing": "server-authoritative",
            "direct_db_access": "blocked",
            "mediation": "nomo-layers",
            "docs": "/docs",
            "note": "Frontend runs on Next.js (http://localhost:20202); API Gateway runs standalone on port 20203.",
        }

# ── Nomo Layer 1: Wrap entire ASGI app with Transport Gateway (outermost) ────
# This must come LAST so it wraps the fully assembled application.
from nomo.layers.layer1_transport import NomoTransportGateway
app = NomoTransportGateway(app)

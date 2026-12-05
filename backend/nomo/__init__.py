"""
Nomo Framework — Core Enterprise Server Package.
Unifies Frontend, Backend, Security Wall, Supabase PostgreSQL 18, and AI Context Memory.

Enforces Core Rules:
1. Pure Class and Object-Based Architecture (COBA) adhering to Single Responsibility Principle.
2. Always Process Data on Server (Server-Authoritative Compute Policy).
3. Zero Direct Database Access (All access mediated through Nomo Verification Layers).
4. Ubiquitous Commercial Key (item_id: ITM-00001).
5. Standardized Sharded Document Output (storage/output/{company}/{type}/{client_name} {last4_digits}.pdf).
6. Dual-Drive Startup Database Backup & Rolling Rotation (10 dumps on primary + secondary mirror).
"""

from .wall import wall, NomoWall, NomoWallMiddleware
from .context import NomoContext, get_tenant_context
from .db import db, NomoDB
from .supabase import supabase, SupabaseAdapter
from .policy import (
    ServerAuthoritativeComputePolicy,
    ServerAuthoritativeComputeError,
)
from .db_gate import (
    NomoDatabaseGate,
    DirectDatabaseAccessForbiddenException,
)
# Hierarchical Layer Stack
from .middleware import NomoFullStackMiddleware
from .layers.layer2_identity import NomoIdentity, NomoIdentityResolver
from .layers.layer3_auth_guard import NomoAuthenticationGuard
from .layers.layer4_rbac import NomoRoleAuthorizationMatrix
from .layers.layer5_tenant import NomoTenantIsolationBarrier
from .layers.layer6_sanitizer import NomoRequestSanitizer
from .layers.layer7_rate_limiter import NomoRateLimiter, nomo_rate_limiter
from .layers.layer8_dispatcher import NomoLazyModuleDispatcher, nomo_dispatcher
from .layers.layer9_context import NomoRequestContext, NomoContextAssembler
from .layers.layer10_persistence import NomoPersistenceOrchestrator
from .layers.layer11_audit import NomoAuditOrchestrator
from .layers.output_link_service import NomoOutputLinkDispatcher, OutputDocumentLink
from .layers.telemetry_service import NomoTelemetryCollector, nomo_telemetry
# Domain Services
from .credential_service import NomoCredentialService, CredentialError
from .user_identity_service import NomoUserIdentityService, UserProfile
# FastAPI Dependency Injectors
from .deps import NomoDeps, get_nomo_context, get_nomo_identity, get_nomo_sanitizer


def __getattr__(name: str):
    # Core Engine & Lifecycle
    if name in ("engine", "NomoEngine", "create_app"):
        from .engine import engine, NomoEngine
        if name == "create_app":
            return engine.create_app
        return engine if name == "engine" else NomoEngine
    if name == "NomoServerDaemon":
        from .server_daemon import NomoServerDaemon
        return NomoServerDaemon

    # Auth & Router
    if name in ("auth", "NomoAuth"):
        from .auth import auth, NomoAuth
        return auth if name == "auth" else NomoAuth
    if name in ("nomo_router", "log_audit_action"):
        from .router import nomo_router, log_audit_action
        return nomo_router if name == "nomo_router" else log_audit_action

    # Universal Core Engines
    if name == "UniversalPersistenceGateway":
        from core.persistence import UniversalPersistenceGateway
        return UniversalPersistenceGateway
    if name == "UniversalSequenceEngine":
        from core.sequence import UniversalSequenceEngine
        return UniversalSequenceEngine
    if name in ("UniversalDocumentVaultDispatcher", "SecurityClawViolationError"):
        from core.vault import UniversalDocumentVaultDispatcher, SecurityClawViolationError
        return UniversalDocumentVaultDispatcher if name == "UniversalDocumentVaultDispatcher" else SecurityClawViolationError
    if name in ("UniversalIndianTaxEngine", "TaxBreakdown", "TaxCalculationSummary", "IndianCurrencyFormatter"):
        from core.tax_engine import UniversalIndianTaxEngine, TaxBreakdown, TaxCalculationSummary, IndianCurrencyFormatter
        return locals()[name]
    if name == "UniversalAuditCoordinator":
        from core.audit import UniversalAuditCoordinator
        return UniversalAuditCoordinator
    if name in ("StartupBackupOrchestrator", "SecondaryDriveMirrorService"):
        from core.backup import StartupBackupOrchestrator, SecondaryDriveMirrorService
        return StartupBackupOrchestrator if name == "StartupBackupOrchestrator" else SecondaryDriveMirrorService

    # Inventory Services
    if name in ("HsnCodeValidator", "InvalidHsnCodeError"):
        from modules.inventory.services.hsn_validator import HsnCodeValidator, InvalidHsnCodeError
        return HsnCodeValidator if name == "HsnCodeValidator" else InvalidHsnCodeError
    if name in ("BarcodeEngine", "ScannerInputParser"):
        from modules.inventory.services.barcode_service import BarcodeEngine, ScannerInputParser
        return BarcodeEngine if name == "BarcodeEngine" else ScannerInputParser

    # Accounting Services
    if name == "IncrementalBalanceEngine":
        from modules.accounting.services.incremental_balance import IncrementalBalanceEngine
        return IncrementalBalanceEngine
    if name in ("FuzzyBankReconciliationEngine", "FuzzyBankTransaction", "FuzzyInvoiceCandidate", "ReconciliationMatch"):
        from modules.accounting.services.fuzzy_bank_reconciler import (
            FuzzyBankReconciliationEngine,
            FuzzyBankTransaction,
            FuzzyInvoiceCandidate,
            ReconciliationMatch,
        )
        return locals()[name]
    if name == "CreditNoteRebalancer":
        from domains.sales.services.credit_note_rebalancer import CreditNoteRebalancer
        return CreditNoteRebalancer

    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


__all__ = [
    # Engine & Security Wall
    "create_app",
    "engine",
    "NomoEngine",
    "wall",
    "NomoWall",
    "NomoWallMiddleware",
    "auth",
    "NomoAuth",
    "nomo_router",
    "log_audit_action",
    "NomoContext",
    "get_tenant_context",
    "db",
    "NomoDB",
    "supabase",
    "SupabaseAdapter",
    "ServerAuthoritativeComputePolicy",
    "ServerAuthoritativeComputeError",
    "NomoDatabaseGate",
    "DirectDatabaseAccessForbiddenException",
    # 11-Layer Hierarchical Stack
    "NomoFullStackMiddleware",
    "NomoIdentity",
    "NomoIdentityResolver",
    "NomoAuthenticationGuard",
    "NomoRoleAuthorizationMatrix",
    "NomoTenantIsolationBarrier",
    "NomoRequestSanitizer",
    "NomoRateLimiter",
    "nomo_rate_limiter",
    "NomoLazyModuleDispatcher",
    "nomo_dispatcher",
    "NomoRequestContext",
    "NomoContextAssembler",
    "NomoPersistenceOrchestrator",
    "NomoAuditOrchestrator",
    "NomoOutputLinkDispatcher",
    "OutputDocumentLink",
    "NomoTelemetryCollector",
    "nomo_telemetry",
    "NomoServerDaemon",
    # Domain Services
    "NomoCredentialService",
    "CredentialError",
    "NomoUserIdentityService",
    "UserProfile",
    # FastAPI Dependency Injectors
    "NomoDeps",
    "get_nomo_context",
    "get_nomo_identity",
    "get_nomo_sanitizer",
    # Universal Core Engines (Dynamically Loaded via __getattr__)
    "UniversalPersistenceGateway",
    "UniversalSequenceEngine",
    "UniversalDocumentVaultDispatcher",
    "SecurityClawViolationError",
    "UniversalIndianTaxEngine",
    "TaxBreakdown",
    "TaxCalculationSummary",
    "IndianCurrencyFormatter",
    "UniversalAuditCoordinator",
    "StartupBackupOrchestrator",
    "SecondaryDriveMirrorService",
    # Inventory Services
    "HsnCodeValidator",
    "InvalidHsnCodeError",
    "BarcodeEngine",
    "ScannerInputParser",
    # Accounting Services
    "IncrementalBalanceEngine",
    "FuzzyBankReconciliationEngine",
    "FuzzyBankTransaction",
    "FuzzyInvoiceCandidate",
    "ReconciliationMatch",
    "CreditNoteRebalancer",
]

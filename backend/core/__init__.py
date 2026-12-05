"""
Core Platform Package for Vyavastha / Nomo ERP.
Contains foundation infrastructure, technical configuration, RFC 7807 exceptions,
base classes, database session management, and ES256 security verifiers.
"""

from .config import settings, Settings
from .exceptions import (
    ERPException,
    EntityNotFoundException,
    StatutoryValidationException,
    InsufficientStockException,
    UnbalancedJournalException,
    SetupRequiredException,
    AuthenticationException,
    PermissionDeniedException,
    IdempotencyConflictException,
    PrintRenderException,
)
from .base import TenantBaseModel, BaseRepository, BaseService
from .database import engine, get_db
from .security import (
    Principal,
    verify_es256_token,
    get_current_principal,
    require_setup_completed,
    require_permission,
)

__all__ = [
    "settings",
    "Settings",
    "ERPException",
    "EntityNotFoundException",
    "StatutoryValidationException",
    "InsufficientStockException",
    "UnbalancedJournalException",
    "SetupRequiredException",
    "AuthenticationException",
    "PermissionDeniedException",
    "IdempotencyConflictException",
    "PrintRenderException",
    "TenantBaseModel",
    "BaseRepository",
    "BaseService",
    "engine",
    "get_db",
    "Principal",
    "verify_es256_token",
    "get_current_principal",
    "require_setup_completed",
    "require_permission",
]

"""
Core Base Classes package (Hard Rule 10).
"""

from .model import TenantBaseModel
from .repository import BaseRepository
from .service import BaseService

__all__ = [
    "TenantBaseModel",
    "BaseRepository",
    "BaseService",
]

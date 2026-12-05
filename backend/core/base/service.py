"""
Generic Base Service adhering to Hard Rule 10.
Coordinates business logic, entity validation, and repository data operations.
"""

from typing import Any, Generic, List, Optional, TypeVar
from core.base.model import TenantBaseModel
from core.base.repository import BaseRepository
from core.exceptions import EntityNotFoundException

T = TypeVar("T", bound=TenantBaseModel)


class BaseService(Generic[T]):
    """
    Generic service base coordinating domain business operations.
    Routers delegate all business logic to service instances.
    """

    def __init__(self, repository: BaseRepository[T]):
        self.repository = repository

    def get_by_id(self, entity_id: Any, tenant_id: Optional[Any] = None) -> T:
        """Fetch entity by ID; raises EntityNotFoundException if not found or belongs to another tenant."""
        entity = self.repository.get_by_id(entity_id)
        if not entity:
            raise EntityNotFoundException(
                resource=self.repository.model_cls.__name__,
                identifier=entity_id,
            )
        if tenant_id and hasattr(entity, "tenant_id") and entity.tenant_id and str(entity.tenant_id) != str(tenant_id):
            raise EntityNotFoundException(
                resource=self.repository.model_cls.__name__,
                identifier=entity_id,
            )
        return entity

    def list(self, tenant_id: Optional[Any] = None, limit: int = 50, offset: int = 0) -> List[T]:
        """Fetch paginated entity collection."""
        return self.repository.list_all(tenant_id=tenant_id, limit=limit, offset=offset)

    def create(self, entity: T) -> T:
        """Persist a new domain entity."""
        return self.repository.add(entity)

    def delete(self, entity_id: Any) -> None:
        """Delete an existing entity."""
        entity = self.get_by_id(entity_id)
        self.repository.delete(entity)


__all__ = ["BaseService"]

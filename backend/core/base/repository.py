"""
Generic Base Repository adhering to Hard Rule 10.
Provides standard CRUD data access methods executed under active tenant session and RLS policies.
"""

from typing import Any, Generic, List, Optional, Type, TypeVar
from nomo.db import Session, select
from core.base.model import TenantBaseModel

T = TypeVar("T", bound=TenantBaseModel)


class BaseRepository(Generic[T]):
    """
    Generic repository providing typed CRUD operations for a specific domain entity.
    All operations execute against the caller-provided database session,
    guaranteeing atomic transaction scope and PostgreSQL RLS boundary enforcement.
    """

    def __init__(self, session: Session, model_cls: Type[T]):
        self.session = session
        self.model_cls = model_cls

    def get_by_id(self, entity_id: Any) -> Optional[T]:
        """Fetch entity by primary key ID."""
        try:
            return self.session.get(self.model_cls, entity_id)
        except Exception as exc:
            err_msg = str(exc)
            if "UndefinedColumn" in err_msg or "does not exist" in err_msg:
                self.session.rollback()
                try:
                    from database import sync_database_schema, engine
                    sync_database_schema(self.session.bind or engine)
                except Exception:
                    pass
                return self.session.get(self.model_cls, entity_id)
            raise

    def list_all(
        self,
        tenant_id: Optional[UUID] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[T]:
        """Retrieve paginated list of entities, scoped to tenant when provided."""
        query = select(self.model_cls)
        if tenant_id and hasattr(self.model_cls, "tenant_id"):
            query = query.where(getattr(self.model_cls, "tenant_id") == tenant_id)
        query = query.offset(offset).limit(limit)
        try:
            return list(self.session.exec(query).all())
        except Exception as exc:
            err_msg = str(exc)
            if "UndefinedColumn" in err_msg or "does not exist" in err_msg:
                self.session.rollback()
                try:
                    from database import sync_database_schema, engine
                    sync_database_schema(self.session.bind or engine)
                except Exception:
                    pass
                query = select(self.model_cls)
                if tenant_id and hasattr(self.model_cls, "tenant_id"):
                    query = query.where(getattr(self.model_cls, "tenant_id") == tenant_id)
                query = query.offset(offset).limit(limit)
                return list(self.session.exec(query).all())
            raise

    def add(self, entity: T) -> T:
        """Add and persist a new entity in the current session."""
        self.session.add(entity)
        self.session.flush()
        return entity

    def update(self, entity: T) -> T:
        """Update and persist an existing entity in the current session."""
        self.session.add(entity)
        self.session.flush()
        return entity

    def delete(self, entity: T) -> None:
        """Mark an entity for deletion in the current session."""
        self.session.delete(entity)
        self.session.flush()


__all__ = ["BaseRepository"]

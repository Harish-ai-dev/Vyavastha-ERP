"""
Nomo DB — Native Data Layer & Persistence Engine.
Powered by SQLAlchemy 2.0 and Pydantic v2. Zero third-party ORM dependencies.
"""
import enum
import uuid
from datetime import datetime, date, timezone
from decimal import Decimal
from typing import Optional, Any, Dict, List, Union, get_origin, get_args

import sqlalchemy as sa
from sqlalchemy import (
    Column,
    Integer,
    BigInteger,
    String,
    Float,
    Boolean,
    DateTime,
    Date,
    Numeric,
    Text,
    JSON,
    ForeignKey,
    select,
    or_,
    and_,
    func,
    text,
    create_engine,
)
from sqlalchemy.orm import (
    DeclarativeBase,
    Session as SASession,
    relationship as Relationship,
)
from pydantic import BaseModel, ConfigDict


def py_type_to_sa_type(py_type: Any) -> Any:
    """Map python type annotation to SQLAlchemy 2.0 column type."""
    origin = get_origin(py_type)
    if origin is Union:
        args = [a for a in get_args(py_type) if a is not type(None)]
        if len(args) == 1:
            py_type = args[0]
            origin = get_origin(py_type)

    if isinstance(py_type, type) and issubclass(py_type, enum.Enum):
        return sa.String(50)

    if py_type is int:
        return sa.Integer
    elif py_type is str:
        return sa.String
    elif py_type is float:
        return sa.Float
    elif py_type is bool:
        return sa.Boolean
    elif py_type is datetime:
        return sa.DateTime(timezone=True)
    elif py_type is date:
        return sa.Date
    elif py_type is uuid.UUID:
        return sa.Uuid(as_uuid=True)
    elif py_type is Decimal:
        return sa.Numeric(14, 2)
    elif py_type in (dict, list, Any) or origin in (dict, list):
        return sa.JSON
    else:
        return sa.String


class NomoFieldInfo:
    """Descriptor holding column metadata for NomoModel declarative mapping."""

    def __init__(
        self,
        default=sa.sql.base._NoArg.NO_ARG,
        *,
        default_factory=None,
        primary_key=False,
        nullable=None,
        index=False,
        unique=False,
        foreign_key=None,
        sa_column=None,
        description=None,
        ge=None,
        gt=None,
        le=None,
        min_length=None,
        max_length=None,
        **kwargs,
    ):
        self.default = default
        self.default_factory = default_factory
        self.primary_key = primary_key
        self.nullable = nullable
        self.index = index
        self.unique = unique
        self.foreign_key = foreign_key
        self.sa_column = sa_column
        self.description = description
        self.ge = ge
        self.gt = gt
        self.le = le
        self.min_length = min_length
        self.max_length = max_length
        self.extra = kwargs


def Field(default=sa.sql.base._NoArg.NO_ARG, **kwargs) -> Any:
    """Field definition function for NomoModel attributes."""
    return NomoFieldInfo(default, **kwargs)


_NOMO_DEFAULTS_REGISTRY: Dict[Any, Dict[str, Any]] = {}


class NomoModel(DeclarativeBase):
    """
    Nomo native declarative base model.
    Combines SQLAlchemy 2.0 ORM persistence with Pydantic v2 data interchange.
    """
    __abstract__ = True

    def __init_subclass__(cls, table: bool = False, **kwargs):
        defaults: Dict[str, Any] = {}
        _NOMO_DEFAULTS_REGISTRY[cls] = defaults

        if table:
            if not hasattr(cls, "__tablename__") or "__tablename__" not in cls.__dict__:
                cls.__tablename__ = cls.__name__.lower()

            all_annotations = {}
            for base in reversed(cls.__mro__):
                if hasattr(base, "__annotations__"):
                    all_annotations.update(base.__annotations__)

            for attr_name, py_type in all_annotations.items():
                if attr_name.startswith("__"):
                    continue
                val = getattr(cls, attr_name, sa.sql.base._NoArg.NO_ARG)

                if isinstance(val, (sa.Column, sa.orm.MappedColumn)):
                    if val.default is not None:
                        defaults[attr_name] = getattr(val.default, "arg", None)
                    continue

                field_info = val if isinstance(val, NomoFieldInfo) else None

                origin = get_origin(py_type)
                args = get_args(py_type)
                is_optional = (origin is Union and type(None) in args)

                if field_info:
                    if field_info.sa_column is not None:
                        col = field_info.sa_column
                        setattr(cls, attr_name, col)
                        if col.default is not None:
                            defaults[attr_name] = getattr(col.default, "arg", None)
                        elif field_info.default_factory is not None:
                            defaults[attr_name] = field_info.default_factory
                        elif field_info.default is not sa.sql.base._NoArg.NO_ARG and field_info.default is not ...:
                            defaults[attr_name] = field_info.default
                        continue

                    pk = field_info.primary_key
                    nullable = field_info.nullable if field_info.nullable is not None else (is_optional or pk)
                    if pk:
                        nullable = False
                    idx = field_info.index
                    uniq = field_info.unique
                    fk = sa.ForeignKey(field_info.foreign_key) if field_info.foreign_key else None
                    sa_t = py_type_to_sa_type(py_type)

                    col_args = [attr_name, sa_t]
                    if fk:
                        col_args.append(fk)

                    col_kwargs = {
                        "primary_key": pk,
                        "nullable": nullable,
                        "index": idx,
                        "unique": uniq,
                    }

                    if field_info.default_factory is not None:
                        col_kwargs["default"] = field_info.default_factory
                        defaults[attr_name] = field_info.default_factory
                    elif field_info.default is not sa.sql.base._NoArg.NO_ARG and field_info.default is not ...:
                        col_kwargs["default"] = field_info.default
                        defaults[attr_name] = field_info.default

                    setattr(cls, attr_name, sa.Column(*col_args, **col_kwargs))
                else:
                    sa_t = py_type_to_sa_type(py_type)
                    col_kwargs = {
                        "primary_key": False,
                        "nullable": is_optional,
                    }
                    if val is not sa.sql.base._NoArg.NO_ARG and val is not ...:
                        col_kwargs["default"] = val
                        defaults[attr_name] = val
                    setattr(cls, attr_name, sa.Column(attr_name, sa_t, **col_kwargs))
        else:
            cls.__abstract__ = True

        super().__init_subclass__(**kwargs)

    def __init__(self, **kwargs):
        # Apply field defaults
        defaults = _NOMO_DEFAULTS_REGISTRY.get(self.__class__) or _NOMO_DEFAULTS_REGISTRY.get(self.__class__.__name__, {})
        for k, def_val in defaults.items():
            if k not in kwargs:
                setattr(self, k, def_val() if callable(def_val) else def_val)

        # Set given keyword arguments
        if hasattr(self, "__table__"):
            col_names = set(self.__table__.columns.keys())
            for k, v in kwargs.items():
                if k in col_names or hasattr(self, k):
                    setattr(self, k, v)
        else:
            for k, v in kwargs.items():
                setattr(self, k, v)

    @classmethod
    def __get_pydantic_core_schema__(cls, source_type: Any, handler: Any) -> Any:
        from pydantic_core import core_schema
        return core_schema.any_schema()

    def model_dump(self, *args, **kwargs) -> Dict[str, Any]:
        """Pydantic v2 compatible dict serialization."""
        res = {}
        if hasattr(self, "__table__"):
            for c in self.__table__.columns:
                val = getattr(self, c.name, None)
                if isinstance(val, (datetime, date)):
                    val = val.isoformat()
                elif isinstance(val, uuid.UUID):
                    val = str(val)
                elif isinstance(val, enum.Enum):
                    val = val.value
                res[c.name] = val
        else:
            for k, v in self.__dict__.items():
                if not k.startswith("_"):
                    res[k] = v
        return res

    def dict(self, *args, **kwargs) -> Dict[str, Any]:
        return self.model_dump(*args, **kwargs)

    def __iter__(self):
        return iter(self.model_dump().items())

    def __getitem__(self, item: str) -> Any:
        return getattr(self, item)

    @classmethod
    def model_validate(cls, obj: Any, *args, **kwargs):
        if isinstance(obj, cls):
            return obj
        if isinstance(obj, dict):
            return cls(**{k: v for k, v in obj.items() if hasattr(cls, k) or (hasattr(cls, "__table__") and k in cls.__table__.columns)})
        if hasattr(obj, "__dict__"):
            return cls(**{c.name: getattr(obj, c.name) for c in cls.__table__.columns if hasattr(obj, c.name)})
        return cls(**kwargs)

    @classmethod
    def from_orm(cls, obj: Any):
        return cls.model_validate(obj)


class NomoSchema(BaseModel):
    """Base Pydantic v2 model for API request bodies and schema validation."""
    model_config = ConfigDict(from_attributes=True, arbitrary_types_allowed=True)


class NomoSession(SASession):
    """Enhanced SQLAlchemy Session providing the Nomo .exec() execution pattern."""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("expire_on_commit", False)
        super().__init__(*args, **kwargs)

    def exec(self, statement: Any, *args, **kwargs) -> Any:
        res = self.execute(statement, *args, **kwargs)
        return res.scalars()


# ── Canonical Exports ────────────────────────────────────────────────────────
Session = NomoSession
col = lambda x: x
nomo_metadata = NomoModel.metadata


class NomoDB:
    """Unified data access layer for multi-tenant ERP entities."""

    def __init__(self, use_appwrite_sync: bool = False):
        self.use_appwrite_sync = use_appwrite_sync

    def get_session(self) -> Session:
        from database import engine
        return Session(engine)

    def find_all(self, model_cls: Any, super_user_id: int) -> List[Any]:
        """Fetch all records of a model for a specific tenant."""
        with self.get_session() as session:
            if hasattr(model_cls, "super_user_id"):
                query = select(model_cls).where(getattr(model_cls, "super_user_id") == super_user_id)
            else:
                query = select(model_cls)
            return session.exec(query).all()

    def get_by_id(self, model_cls: Any, item_id: int, super_user_id: int) -> Optional[Any]:
        """Fetch a single record by ID, verifying tenant boundary."""
        with self.get_session() as session:
            item = session.get(model_cls, item_id)
            if item and hasattr(item, "super_user_id"):
                if item.super_user_id != super_user_id:
                    return None
            return item

    def save(self, item: Any, super_user_id: Optional[int] = None) -> Any:
        """Persist an item to the primary DB."""
        if super_user_id and hasattr(item, "super_user_id"):
            item.super_user_id = super_user_id

        with self.get_session() as session:
            session.add(item)
            session.commit()
            session.refresh(item)

        return item

    def delete(self, item: Any) -> bool:
        """Remove an item from primary DB."""
        with self.get_session() as session:
            session.delete(item)
            session.commit()
        return True


db = NomoDB()

__all__ = [
    "NomoModel",
    "NomoSchema",
    "NomoFieldInfo",
    "Field",
    "NomoSession",
    "Session",
    "NomoDB",
    "db",
    "select",
    "or_",
    "and_",
    "func",
    "text",
    "col",
    "create_engine",
    "Relationship",
    "nomo_metadata",
    "Column",
    "Integer",
    "BigInteger",
    "String",
    "Float",
    "Boolean",
    "DateTime",
    "Date",
    "Numeric",
    "Text",
    "JSON",
    "ForeignKey",
]

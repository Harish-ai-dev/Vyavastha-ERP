"""
Parties Repository inheriting from BaseRepository.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, or_, select
from core.base.repository import BaseRepository
from modules.parties.models import Party


class PartyRepository(BaseRepository[Party]):
    def __init__(self, session: Session):
        super().__init__(session, Party)

    def list_by_type(
        self,
        tenant_id: Optional[UUID] = None,
        party_type: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Party]:
        stmt = select(Party).where(Party.is_active == True)
        if tenant_id:
            stmt = stmt.where(Party.tenant_id == tenant_id)
        if party_type:
            pt = party_type.upper()
            if pt in ("CUSTOMER", "VENDOR"):
                stmt = stmt.where((Party.party_type == pt) | (Party.party_type == "BOTH"))
            else:
                stmt = stmt.where(Party.party_type == pt)
        if isinstance(search, str) and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Party.legal_name.ilike(term),
                    Party.trade_name.ilike(term),
                    Party.gstin.ilike(term),
                    Party.city.ilike(term),
                )
            )
        stmt = stmt.order_by(Party.updated_at.desc(), Party.legal_name.asc()).offset(offset).limit(limit)
        return list(self.session.exec(stmt).all())

    def list_parties(
        self,
        tenant_id: Optional[UUID] = None,
        party_type: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Party]:
        return self.list_by_type(
            tenant_id=tenant_id, party_type=party_type, search=search, limit=limit, offset=offset
        )

    def get_by_gstin(self, gstin: str, tenant_id: Optional[UUID] = None) -> Optional[Party]:
        stmt = select(Party).where(Party.gstin == gstin.upper())
        if tenant_id:
            stmt = stmt.where(Party.tenant_id == tenant_id)
        return self.session.exec(stmt).first()


__all__ = ["PartyRepository"]

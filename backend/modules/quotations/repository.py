"""
Quotation Repositories for Quotations and BOQ Items.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, select
from core.base.repository import BaseRepository
from modules.quotations.models import Quotation, QuotationItem


class QuotationRepository(BaseRepository[Quotation]):
    def __init__(self, session: Session):
        super().__init__(session, Quotation)

    def list_quotations(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Quotation]:
        stmt = select(Quotation)
        if tenant_id:
            stmt = stmt.where(Quotation.tenant_id == tenant_id)
        if party_id:
            stmt = stmt.where(Quotation.party_id == party_id)
        if status:
            stmt = stmt.where(Quotation.status == status.upper())
        stmt = stmt.order_by(Quotation.quotation_date.desc()).offset(offset).limit(limit)
        try:
            return list(self.session.exec(stmt).all())
        except Exception as exc:
            err_msg = str(exc)
            if "UndefinedColumn" in err_msg or "does not exist" in err_msg:
                self.session.rollback()
                try:
                    from database import sync_database_schema, engine
                    sync_database_schema(self.session.bind or engine)
                except Exception:
                    pass
                return list(self.session.exec(stmt).all())
            raise

    def get_by_number(self, quotation_number: str, tenant_id: Optional[UUID] = None) -> Optional[Quotation]:
        stmt = select(Quotation).where(Quotation.quotation_number == quotation_number)
        if tenant_id:
            stmt = stmt.where(Quotation.tenant_id == tenant_id)
        return self.session.exec(stmt).first()


class QuotationItemRepository(BaseRepository[QuotationItem]):
    def __init__(self, session: Session):
        super().__init__(session, QuotationItem)

    def list_by_quotation(self, quotation_id: UUID) -> List[QuotationItem]:
        stmt = select(QuotationItem).where(QuotationItem.quotation_id == quotation_id)
        return list(self.session.exec(stmt).all())


__all__ = ["QuotationRepository", "QuotationItemRepository"]

"""
Purchase Bill Repositories.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, select
from core.base.repository import BaseRepository
from modules.purchases.models import PurchaseBill, PurchaseBillItem


class PurchaseBillRepository(BaseRepository[PurchaseBill]):
    def __init__(self, session: Session):
        super().__init__(session, PurchaseBill)

    def list_bills(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        payment_status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[PurchaseBill]:
        stmt = select(PurchaseBill)
        if tenant_id:
            stmt = stmt.where(PurchaseBill.tenant_id == tenant_id)
        if party_id:
            stmt = stmt.where(PurchaseBill.party_id == party_id)
        if status:
            stmt = stmt.where(PurchaseBill.status == status.upper())
        if payment_status:
            stmt = stmt.where(PurchaseBill.payment_status == payment_status.upper())
        stmt = stmt.order_by(PurchaseBill.bill_date.desc()).offset(offset).limit(limit)
        return list(self.session.exec(stmt).all())

    def get_by_number(self, bill_number: str, tenant_id: Optional[UUID] = None) -> Optional[PurchaseBill]:
        stmt = select(PurchaseBill).where(PurchaseBill.bill_number == bill_number)
        if tenant_id:
            stmt = stmt.where(PurchaseBill.tenant_id == tenant_id)
        return self.session.exec(stmt).first()


class PurchaseBillItemRepository(BaseRepository[PurchaseBillItem]):
    def __init__(self, session: Session):
        super().__init__(session, PurchaseBillItem)

    def list_by_bill(self, bill_id: UUID) -> List[PurchaseBillItem]:
        stmt = select(PurchaseBillItem).where(PurchaseBillItem.bill_id == bill_id)
        return list(self.session.exec(stmt).all())


__all__ = ["PurchaseBillRepository", "PurchaseBillItemRepository"]

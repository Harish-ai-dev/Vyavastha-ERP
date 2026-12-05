"""
Sales Repositories for Sales Invoices and Invoice Line Items.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, select
from core.base.repository import BaseRepository
from modules.sales.models import SalesInvoice, SalesInvoiceItem, SalesOrder, SalesOrderItem


class SalesOrderRepository(BaseRepository[SalesOrder]):
    def __init__(self, session: Session):
        super().__init__(session, SalesOrder)

    def list_orders(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[SalesOrder]:
        stmt = select(SalesOrder)
        if tenant_id:
            stmt = stmt.where(SalesOrder.tenant_id == tenant_id)
        if party_id:
            stmt = stmt.where(SalesOrder.party_id == party_id)
        if status:
            stmt = stmt.where(SalesOrder.status == status.upper())
        stmt = stmt.order_by(SalesOrder.order_date.desc()).offset(offset).limit(limit)
        try:
            return list(self.session.exec(stmt).all())
        except Exception:
            self.session.rollback()
            return []


class SalesOrderItemRepository(BaseRepository[SalesOrderItem]):
    def __init__(self, session: Session):
        super().__init__(session, SalesOrderItem)

    def list_by_order(self, sales_order_id: UUID) -> List[SalesOrderItem]:
        stmt = select(SalesOrderItem).where(SalesOrderItem.sales_order_id == sales_order_id)
        return list(self.session.exec(stmt).all())


class SalesInvoiceRepository(BaseRepository[SalesInvoice]):
    def __init__(self, session: Session):
        super().__init__(session, SalesInvoice)

    def list_invoices(
        self,
        tenant_id: Optional[UUID] = None,
        party_id: Optional[UUID] = None,
        status: Optional[str] = None,
        payment_status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[SalesInvoice]:
        stmt = select(SalesInvoice)
        if tenant_id:
            stmt = stmt.where(SalesInvoice.tenant_id == tenant_id)
        if party_id:
            stmt = stmt.where(SalesInvoice.party_id == party_id)
        if status:
            stmt = stmt.where(SalesInvoice.status == status.upper())
        if payment_status:
            stmt = stmt.where(SalesInvoice.payment_status == payment_status.upper())
        stmt = stmt.order_by(SalesInvoice.invoice_date.desc()).offset(offset).limit(limit)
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
                stmt = select(SalesInvoice)
                if tenant_id:
                    stmt = stmt.where(SalesInvoice.tenant_id == tenant_id)
                if party_id:
                    stmt = stmt.where(SalesInvoice.party_id == party_id)
                if status:
                    stmt = stmt.where(SalesInvoice.status == status.upper())
                if payment_status:
                    stmt = stmt.where(SalesInvoice.payment_status == payment_status.upper())
                stmt = stmt.order_by(SalesInvoice.invoice_date.desc()).offset(offset).limit(limit)
                return list(self.session.exec(stmt).all())
            raise

    def get_by_number(self, invoice_number: str, tenant_id: Optional[UUID] = None) -> Optional[SalesInvoice]:
        stmt = select(SalesInvoice).where(SalesInvoice.invoice_number == invoice_number)
        if tenant_id:
            stmt = stmt.where(SalesInvoice.tenant_id == tenant_id)
        try:
            return self.session.exec(stmt).first()
        except Exception as exc:
            err_msg = str(exc)
            if "UndefinedColumn" in err_msg or "does not exist" in err_msg:
                self.session.rollback()
                try:
                    from database import sync_database_schema, engine
                    sync_database_schema(self.session.bind or engine)
                except Exception:
                    pass
                return self.session.exec(stmt).first()
            raise


class SalesInvoiceItemRepository(BaseRepository[SalesInvoiceItem]):
    def __init__(self, session: Session):
        super().__init__(session, SalesInvoiceItem)

    def list_by_invoice(self, invoice_id: UUID) -> List[SalesInvoiceItem]:
        stmt = select(SalesInvoiceItem).where(SalesInvoiceItem.invoice_id == invoice_id)
        return list(self.session.exec(stmt).all())


__all__ = [
    "SalesInvoiceRepository",
    "SalesInvoiceItemRepository",
    "SalesOrderRepository",
    "SalesOrderItemRepository",
]

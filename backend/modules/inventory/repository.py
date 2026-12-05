"""
Inventory Repositories for Item Master and Stock Ledger Movements.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, or_, select
from core.base.repository import BaseRepository
from modules.inventory.models import Item, StockMovement


class ItemRepository(BaseRepository[Item]):
    def __init__(self, session: Session):
        super().__init__(session, Item)

    def list_items(
        self,
        tenant_id: Optional[UUID] = None,
        item_type: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Item]:
        stmt = select(Item).where(Item.is_active == True)
        if tenant_id:
            stmt = stmt.where(Item.tenant_id == tenant_id)
        if item_type:
            stmt = stmt.where(Item.item_type == item_type.upper())
        if isinstance(search, str) and search.strip():
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Item.name.ilike(term),
                    Item.sku.ilike(term),
                    Item.item_id.ilike(term),
                    Item.hsn_sac.ilike(term),
                    Item.barcode.ilike(term),
                    Item.brand.ilike(term),
                )
            )
        stmt = stmt.order_by(Item.updated_at.desc(), Item.name.asc()).offset(offset).limit(limit)
        return list(self.session.exec(stmt).all())

    def get_by_sku(self, sku: str, tenant_id: Optional[UUID] = None) -> Optional[Item]:
        stmt = select(Item).where(Item.sku == sku)
        if tenant_id:
            stmt = stmt.where(Item.tenant_id == tenant_id)
        return self.session.exec(stmt).first()

    def get_by_item_id(self, item_id: str, tenant_id: Optional[UUID] = None) -> Optional[Item]:
        """Lookup by ubiquitous commercial key (e.g. ITM-00001)."""
        stmt = select(Item).where(Item.item_id == item_id)
        if tenant_id:
            stmt = stmt.where(Item.tenant_id == tenant_id)
        return self.session.exec(stmt).first()

    def get_by_barcode(self, barcode: str, tenant_id: Optional[UUID] = None) -> Optional[Item]:
        """Lookup by Code128 / QR barcode string."""
        stmt = select(Item).where(Item.barcode == barcode)
        if tenant_id:
            stmt = stmt.where(Item.tenant_id == tenant_id)
        return self.session.exec(stmt).first()

    def find_by_scanner_code(self, code: str, tenant_id: Optional[UUID] = None) -> Optional[Item]:
        """
        Fast multi-key lookup for optical scanner guns (keyboard-wedge):
        Checks item_id, barcode, sku, and serial_no in a single indexed query.
        """
        clean_code = code.strip().upper()
        stmt = select(Item).where(
            (Item.item_id == clean_code)
            | (Item.barcode == clean_code)
            | (Item.sku == clean_code)
            | (Item.serial_no == clean_code)
        )
        if tenant_id:
            stmt = stmt.where(Item.tenant_id == tenant_id)
        return self.session.exec(stmt).first()


class StockMovementRepository(BaseRepository[StockMovement]):
    def __init__(self, session: Session):
        super().__init__(session, StockMovement)

    def list_by_item(
        self,
        item_id: UUID,
        limit: int = 50,
        offset: int = 0,
    ) -> List[StockMovement]:
        stmt = (
            select(StockMovement)
            .where(StockMovement.item_id == item_id)
            .order_by(StockMovement.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(self.session.exec(stmt).all())


__all__ = ["ItemRepository", "StockMovementRepository"]

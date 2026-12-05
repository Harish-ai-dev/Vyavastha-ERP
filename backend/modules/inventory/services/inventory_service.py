"""
Inventory Service coordinating stock tracking and stock movements.
"""

from decimal import Decimal
from typing import List, Optional
from uuid import UUID, uuid4
from nomo.db import Session, select

from core.base.service import BaseService
from core.exceptions import EntityNotFoundException, InsufficientStockException
from modules.inventory.models import Item, StockMovement, Warehouse
from modules.inventory.repository import ItemRepository, StockMovementRepository
from modules.inventory.schemas import (
    ItemCreate,
    ItemUpdate,
    StockAdjustmentRequest,
    StockEntryCreate,
    WarehouseCreate,
)
from modules.inventory.services.hsn_validator import HsnCodeValidator
from modules.inventory.services.barcode_service import ScannerInputParser
from core.sequence import UniversalSequenceEngine


class InventoryService(BaseService[Item]):
    def __init__(self, session: Session):
        self.session = session
        self.item_repo = ItemRepository(session)
        self.movement_repo = StockMovementRepository(session)
        super().__init__(self.item_repo)

    def create_item(self, tenant_id: UUID, payload: ItemCreate) -> Item:
        # 1. Statutory HSN/SAC code validation when non-default provided
        if payload.hsn_sac and payload.hsn_sac.strip() != "0000":
            HsnCodeValidator.validate(payload.hsn_sac)

        # 2. Assign ubiquitous commercial key item_id if not explicitly provided
        assigned_item_id = (payload.item_id or "").strip().upper() or UniversalSequenceEngine.get_next_sequence(
            self.session, tenant_id, "ITM"
        )
        item_type_u = payload.item_type.upper()

        # 3. Barcode default to item_id if empty
        assigned_barcode = (payload.barcode or "").strip() or assigned_item_id

        item = Item(
            id=uuid4(),
            tenant_id=tenant_id,
            item_id=assigned_item_id,
            name=payload.name.strip(),
            item_type=item_type_u,
            is_service=(item_type_u == "SERVICES"),
            category_id=payload.category_id,
            brand=payload.brand.strip() if payload.brand else None,
            model_number=payload.model_number.strip() if payload.model_number else None,
            hsn_sac=payload.hsn_sac.strip(),
            sku=payload.sku.strip() if payload.sku else assigned_item_id,
            unit=payload.unit.strip().upper(),
            purchase_price=payload.purchase_price,
            selling_price=payload.selling_price,
            mrp=payload.mrp,
            gst_rate=payload.gst_rate,
            current_stock=payload.initial_stock,
            reorder_level=payload.reorder_level,
            picture_url=payload.picture_url,
            barcode=assigned_barcode,
            serial_no=payload.serial_no.strip() if payload.serial_no else None,
            description_line_1=payload.description_line_1,
            description_line_2=payload.description_line_2,
            description_line_3=payload.description_line_3,
            description_line_4=payload.description_line_4,
            extra_description_lines=payload.extra_description_lines,
            is_active=True,
        )

        self.item_repo.add(item)

        if payload.initial_stock > Decimal("0.0000") and item_type_u == "GOODS":
            movement = StockMovement(
                id=uuid4(),
                tenant_id=tenant_id,
                item_id=item.id,
                movement_type="IN",
                reference_type="ADJUSTMENT",
                reference_id=item.id,
                quantity=payload.initial_stock,
                unit_cost=payload.purchase_price,
                balance_after=payload.initial_stock,
            )
            self.movement_repo.add(movement)

        return item

    def get_by_code_or_id(self, code_or_id: str, tenant_id: Optional[UUID] = None) -> Item:
        """
        Retrieves item by ubiquitous commercial key (ITM-00001), barcode, SKU, or UUID string,
        strictly scoped to tenant when provided.
        """
        item = self.item_repo.find_by_scanner_code(code_or_id, tenant_id=tenant_id)
        if item:
            return item

        try:
            parsed_uuid = UUID(str(code_or_id))
            item = self.item_repo.get_by_id(parsed_uuid)
            if item and (not tenant_id or str(item.tenant_id) == str(tenant_id)):
                return item
        except (ValueError, TypeError, AttributeError):
            pass

        raise EntityNotFoundException("Item", str(code_or_id))

    def scan_barcode(self, raw_input: str, tenant_id: Optional[UUID] = None) -> Item:
        """
        Fast optical scanner gun lookup: normalizes scanner wedge input and seeks item scoped to tenant.
        """
        is_valid, parsed_code = ScannerInputParser.parse_scan_event(raw_input)
        lookup_code = parsed_code if (is_valid and parsed_code) else str(raw_input).strip()
        item = self.item_repo.find_by_scanner_code(lookup_code, tenant_id=tenant_id)
        if not item:
            raise EntityNotFoundException("Item with Barcode/ID", lookup_code)
        return item

    def update_item(self, item_id: UUID, payload: ItemUpdate, tenant_id: Optional[UUID] = None) -> Item:
        item = self.get_by_id(item_id, tenant_id=tenant_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            if field == "category_id" and isinstance(value, int):
                continue
            setattr(item, field, value)
        if item.item_type:
            item.is_service = item.item_type.upper() == "SERVICES"
        self.session.add(item)
        self.session.flush()
        return item

    def deactivate_item(self, item_id: UUID, tenant_id: Optional[UUID] = None) -> dict:
        item = self.get_by_id(item_id, tenant_id=tenant_id)
        item.is_active = False
        self.session.add(item)
        self.session.flush()
        return {"ok": True, "id": str(item.id), "status": "deleted"}

    def deduct_stock(
        self,
        item_id: UUID,
        quantity: Decimal,
        reference_type: str,
        reference_id: UUID,
        unit_cost: Decimal = Decimal("0.00"),
    ) -> StockMovement:
        """
        Deducts physical stock for Goods items.
        Raises InsufficientStockException (HTTP 409) if stock < quantity.
        """
        item = self.get_by_id(item_id)
        if item.item_type.upper() == "SERVICES":
            # Services have no physical inventory
            return None  # type: ignore

        if item.current_stock < quantity:
            raise InsufficientStockException(
                item_name=item.name,
                requested=float(quantity),
                available=float(item.current_stock),
            )

        new_balance = item.current_stock - quantity
        item.current_stock = new_balance
        self.session.add(item)

        movement = StockMovement(
            id=uuid4(),
            tenant_id=item.tenant_id,
            item_id=item.id,
            movement_type="OUT",
            reference_type=reference_type,
            reference_id=reference_id,
            quantity=quantity,
            unit_cost=unit_cost,
            balance_after=new_balance,
        )
        return self.movement_repo.add(movement)

    def add_stock(
        self,
        item_id: UUID,
        quantity: Decimal,
        reference_type: str,
        reference_id: UUID,
        unit_cost: Decimal,
    ) -> StockMovement:
        """Adds inward stock quantity."""
        item = self.get_by_id(item_id)
        if item.item_type.upper() == "SERVICES":
            return None  # type: ignore

        new_balance = item.current_stock + quantity
        item.current_stock = new_balance
        self.session.add(item)

        movement = StockMovement(
            id=uuid4(),
            tenant_id=item.tenant_id,
            item_id=item.id,
            movement_type="IN",
            reference_type=reference_type,
            reference_id=reference_id,
            quantity=quantity,
            unit_cost=unit_cost,
            balance_after=new_balance,
        )
        return self.movement_repo.add(movement)

    def list_items(
        self,
        tenant_id: Optional[UUID] = None,
        item_type: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Item]:
        return self.item_repo.list_items(
            tenant_id=tenant_id, item_type=item_type, search=search, limit=limit, offset=offset
        )

    def list_movements(self, item_id: UUID, limit: int = 50, offset: int = 0) -> List[StockMovement]:
        return self.movement_repo.list_by_item(item_id, limit=limit, offset=offset)

    def adjust_stock(self, tenant_id: UUID, payload: StockAdjustmentRequest) -> StockMovement:
        item = self.get_by_id(payload.item_id, tenant_id=tenant_id)
        if payload.movement_type:
            mv_type = payload.movement_type.strip().upper()
            delta = Decimal(str(payload.quantity))
        else:
            target = Decimal(str(payload.quantity))
            diff = target - Decimal(str(item.current_stock or 0))
            if diff >= Decimal("0"):
                mv_type = "IN"
                delta = diff
            else:
                mv_type = "OUT"
                delta = abs(diff)

        new_balance = (
            Decimal(str(item.current_stock)) + delta
            if mv_type == "IN"
            else max(Decimal("0.0000"), Decimal(str(item.current_stock)) - delta)
        )
        item.current_stock = new_balance
        self.session.add(item)

        movement = StockMovement(
            id=uuid4(),
            tenant_id=tenant_id,
            item_id=item.id,
            movement_type=mv_type,
            reference_type="ADJUSTMENT",
            reference_id=item.id,
            quantity=delta,
            unit_cost=payload.unit_cost or item.purchase_price,
            balance_after=new_balance,
            remarks=payload.reason,
        )
        return self.movement_repo.add(movement)

    def list_tenant_movements(self, tenant_id: UUID, limit: int = 100) -> List[StockMovement]:
        stmt = (
            select(StockMovement)
            .where(StockMovement.tenant_id == tenant_id)
            .order_by(StockMovement.created_at.desc())
            .limit(limit)
        )
        return list(self.session.exec(stmt).all())

    def create_stock_entry(self, tenant_id: UUID, payload: StockEntryCreate) -> StockMovement:
        adj = StockAdjustmentRequest(
            item_id=payload.item_id,
            movement_type=payload.movement_type,
            quantity=payload.quantity,
            unit_cost=payload.unit_cost,
            reason=payload.notes or payload.reference_type,
        )
        return self.adjust_stock(tenant_id, adj)

    def list_warehouses(self, tenant_id: UUID) -> List[Warehouse]:
        stmt = select(Warehouse).where(Warehouse.tenant_id == tenant_id, Warehouse.is_active == True)
        return list(self.session.exec(stmt).all())

    def create_warehouse(self, tenant_id: UUID, payload: WarehouseCreate) -> Warehouse:
        existing = self.list_warehouses(tenant_id)
        wh = Warehouse(
            id=uuid4(),
            tenant_id=tenant_id,
            code=(payload.code or f"WH-{len(existing) + 1:03d}").strip().upper(),
            name=payload.name.strip(),
            warehouse_type=payload.warehouse_type.upper(),
            address_line1=payload.address_line1,
            city=payload.city,
            state=payload.state,
            pincode=payload.pincode,
            manager_name=payload.manager_name,
            phone=payload.phone,
            is_default=payload.is_default or len(existing) == 0,
            is_active=True,
        )
        self.session.add(wh)
        self.session.flush()
        return wh


__all__ = ["InventoryService"]

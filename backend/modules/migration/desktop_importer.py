"""
Generic Desktop Accounting Data Importer.
Seamlessly migrates Chart of Accounts, Item Catalog, Parties, and Opening Balances
from legacy desktop software dumps into the modern relational database.
Strictly adheres to Hard Rule 1 (Zero hardcoded entity data),
Hard Rule 4 (Role-based account mapping), and Hard Rule 9 (Decimal precision).
"""

from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from uuid import UUID, uuid4
from nomo.db import Session, select

from modules.accounting.cache import BalanceCacheService
from modules.accounting.models import JournalEntry, JournalItem
from modules.inventory.models import Item, StockMovement
from modules.parties.models import Party
from modules.tenants.models import Account, AccountRoleMapping


def _get_field(d: Dict[str, Any], *keys: str, default: Any = None) -> Any:
    """Helper to retrieve field values using case-insensitive/flexible keys."""
    for k in keys:
        if k in d and d[k] is not None:
            return d[k]
        # Case-insensitive match
        for actual_k, val in d.items():
            if actual_k.lower() == k.lower() and val is not None:
                return val
    return default


def _parse_decimal(val: Any, default: str = "0.00") -> Decimal:
    """Safely converts arbitrary numeric/string input to Decimal."""
    if val is None or val == "":
        return Decimal(default)
    try:
        return Decimal(str(val))
    except Exception:
        return Decimal(default)


class DesktopDataImporter:
    """
    Generic importer engine for enterprise desktop accounting exports.
    Handles deduplication, classification, stock movements, and balanced opening journals.
    """

    @staticmethod
    def normalize_unit(unit_name: Optional[str]) -> str:
        """Standardizes measurement unit strings to standard codes."""
        if not unit_name:
            return "NOS"
        u = unit_name.strip().upper()
        mapping = {
            "PCS": "PCS",
            "PCS.": "PCS",
            "PIECES": "PCS",
            "PIECE": "PCS",
            "UNITS": "NOS",
            "UNIT": "NOS",
            "NOS": "NOS",
            "NOS.": "NOS",
            "NUMBERS": "NOS",
            "KGS": "KG",
            "KGS.": "KG",
            "KG": "KG",
            "KILOGRAMS": "KG",
            "GMS": "GMS",
            "GMS.": "GMS",
            "GRAMS": "GMS",
            "METRE": "MTR",
            "METER": "MTR",
            "MTR": "MTR",
            "TONNE": "TON",
            "TON": "TON",
            "DOZEN": "DOZ",
            "BOX": "BOX",
            "SET": "SET",
            "N.A.": "NOS",
        }
        return mapping.get(u, "NOS")

    @staticmethod
    def infer_account_type(name: str, group_info: Optional[str] = None) -> str:
        """
        Infers GAAP account classification (Asset, Liability, Equity, Income, Expense)
        from account title or group hints.
        """
        combined = f"{name} {group_info or ''}".lower()
        if any(w in combined for w in ["bank", "cash", "debtor", "receivable", "deposit", "asset", "investment"]):
            return "Asset"
        if any(w in combined for w in ["creditor", "payable", "gst", "cgst", "sgst", "igst", "tax", "duty", "duties", "loan", "liability"]):
            return "Liability"
        if any(w in combined for w in ["capital", "equity", "drawing", "reserve", "surplus"]):
            return "Equity"
        if any(w in combined for w in ["sale", "revenue", "income", "turnover", "receipt"]):
            return "Income"
        return "Expense"

    @classmethod
    def import_items(
        cls,
        session: Session,
        tenant_id: UUID,
        items_data: List[Dict[str, Any]],
        unit_map: Optional[Dict[str, str]] = None,
    ) -> Tuple[int, List[StockMovement]]:
        """
        Imports catalog goods and services, creates initial StockMovement entries,
        and ensures inventory balances are correctly established.
        """
        unit_map = unit_map or {}
        imported_count = 0
        stock_movements: List[StockMovement] = []

        for row in items_data:
            name = str(_get_field(row, "Name", "name", "ItemName", default="")).strip()
            if not name:
                continue

            code = str(_get_field(row, "Code", "code", "ItemCode", default="")).strip()
            hsn = str(_get_field(row, "HSNCode", "hsn_sac", "hsn", default="")).strip()
            raw_unit = str(_get_field(row, "Unit", "unit", default="NOS"))
            resolved_unit = unit_map.get(raw_unit, cls.normalize_unit(raw_unit))

            # Classification: Services standard HSN starts with 99
            item_type = "SERVICES" if hsn.startswith("99") else "GOODS"

            purc_price = _parse_decimal(_get_field(row, "PurcPrice", "purchase_price", default="0.00"))
            sale_price = _parse_decimal(_get_field(row, "SalePrice", "selling_price", default="0.00"))
            mrp = _parse_decimal(_get_field(row, "MRP", "mrp", default="0.00"))
            selling_rate = sale_price if sale_price > Decimal("0.00") else mrp

            gst_rate = _parse_decimal(_get_field(row, "GSTRate", "gst_rate", "TaxRate", default="18.00"))
            opening_stock = _parse_decimal(_get_field(row, "OpeningStock", "opening_stock", "Stock", default="0.0000"))

            # Check if item exists in tenant
            existing = session.exec(
                select(Item).where(
                    Item.tenant_id == tenant_id,
                    Item.name == name,
                )
            ).first()

            if existing:
                existing.hsn_sac = hsn or existing.hsn_sac
                existing.unit = resolved_unit
                if selling_rate > Decimal("0.00"):
                    existing.selling_price = selling_rate
                if purc_price > Decimal("0.00"):
                    existing.purchase_price = purc_price
                target_item = existing
            else:
                target_item = Item(
                    tenant_id=tenant_id,
                    name=name,
                    sku=code if code else None,
                    item_type=item_type,
                    hsn_sac=hsn or "0000",
                    unit=resolved_unit,
                    purchase_price=purc_price,
                    selling_price=selling_rate,
                    gst_rate=gst_rate,
                    current_stock=opening_stock,
                    is_active=True,
                )
                session.add(target_item)
                session.flush()
                imported_count += 1

            # Create opening stock movement if opening stock exists
            if opening_stock > Decimal("0.0000") and not existing:
                movement = StockMovement(
                    tenant_id=tenant_id,
                    item_id=target_item.id,
                    movement_type="IN",
                    reference_type="OPENING_BALANCE",
                    reference_id=target_item.id,
                    quantity=opening_stock,
                    unit_cost=purc_price,
                    balance_after=opening_stock,
                )
                session.add(movement)
                stock_movements.append(movement)

        return imported_count, stock_movements

    @classmethod
    def import_accounts(
        cls,
        session: Session,
        tenant_id: UUID,
        accounts_data: List[Dict[str, Any]],
    ) -> Tuple[int, Dict[str, UUID]]:
        """
        Imports Chart of Accounts, maps standard system roles, and returns name-to-UUID dictionary.
        """
        imported_count = 0
        account_map: Dict[str, UUID] = {}

        for row in accounts_data:
            name = str(_get_field(row, "Name", "name", "AccountName", default="")).strip()
            if not name:
                continue

            code = str(_get_field(row, "Code", "code", default=name[:10])).strip()
            acc_type = _get_field(row, "AccountType", "account_type")
            if not acc_type:
                acc_type = cls.infer_account_type(name)

            existing = session.exec(
                select(Account).where(
                    Account.tenant_id == tenant_id,
                    Account.name == name,
                )
            ).first()

            if existing:
                account_map[name.lower()] = existing.id
                account_map[str(code)] = existing.id
            else:
                acc = Account(
                    tenant_id=tenant_id,
                    code=str(code),
                    name=name,
                    account_type=acc_type,
                    is_active=True,
                )
                session.add(acc)
                session.flush()
                imported_count += 1
                account_map[name.lower()] = acc.id
                account_map[str(code)] = acc.id

        # Setup standard AccountRoleMappings if missing
        cls.ensure_system_roles(session, tenant_id, account_map)
        return imported_count, account_map

    @classmethod
    def ensure_system_roles(
        cls,
        session: Session,
        tenant_id: UUID,
        account_map: Dict[str, UUID],
    ) -> None:
        """
        Binds functional roles (Hard Rule 4) to discovered accounts so
        the transactional PostingCoordinator works out of the box.
        """
        role_candidates = {
            "receivable": ["sundry debtors", "trade debtors", "debtors", "accounts receivable"],
            "payable": ["sundry creditors", "trade creditors", "creditors", "accounts payable"],
            "sales": ["sales", "sales account", "revenue", "income from sales"],
            "output_cgst": ["cgst output", "output cgst", "cgst payable", "cgst"],
            "output_sgst": ["sgst output", "output sgst", "sgst payable", "sgst"],
            "output_igst": ["igst output", "output igst", "igst payable", "igst"],
            "bank": ["bank", "bank account", "current account"],
            "cash": ["cash", "cash in hand", "petty cash"],
        }

        for role, keywords in role_candidates.items():
            existing_role = session.exec(
                select(AccountRoleMapping).where(
                    AccountRoleMapping.tenant_id == tenant_id,
                    AccountRoleMapping.role == role,
                )
            ).first()

            if not existing_role:
                # Find matching account by keyword
                target_id = None
                for kw in keywords:
                    if kw in account_map:
                        target_id = account_map[kw]
                        break
                    for acc_name, acc_id in account_map.items():
                        if kw in acc_name:
                            target_id = acc_id
                            break
                    if target_id:
                        break

                if target_id:
                    role_map = AccountRoleMapping(
                        tenant_id=tenant_id,
                        role=role,
                        account_id=target_id,
                    )
                    session.add(role_map)

    @classmethod
    def import_parties(
        cls,
        session: Session,
        tenant_id: UUID,
        parties_data: List[Dict[str, Any]],
    ) -> int:
        """
        Imports Customer and Vendor entities with full statutory GST details.
        """
        imported_count = 0

        for row in parties_data:
            legal_name = str(_get_field(row, "LegalName", "legal_name", "Name", "name", default="")).strip()
            if not legal_name:
                continue

            party_type = str(_get_field(row, "PartyType", "party_type", default="CUSTOMER")).upper()
            if party_type not in ("CUSTOMER", "VENDOR"):
                party_type = "CUSTOMER"

            gstin = _get_field(row, "GSTIN", "gstin", "GSTNo")
            pan = _get_field(row, "PAN", "pan", "ITPAN")
            if gstin and not pan and len(str(gstin)) == 15:
                pan = str(gstin)[2:12]

            state = str(_get_field(row, "State", "state", default="Delhi"))
            state_code = str(_get_field(row, "StateCode", "state_code", default="07"))
            if gstin and len(str(gstin)) >= 2 and str(gstin)[:2].isdigit():
                state_code = str(gstin)[:2]

            existing = session.exec(
                select(Party).where(
                    Party.tenant_id == tenant_id,
                    Party.legal_name == legal_name,
                )
            ).first()

            if not existing:
                party = Party(
                    tenant_id=tenant_id,
                    party_type=party_type,
                    legal_name=legal_name,
                    trade_name=_get_field(row, "TradeName", "trade_name", "PrintName"),
                    gstin=str(gstin).strip().upper() if gstin else None,
                    pan=str(pan).strip().upper() if pan else None,
                    email=_get_field(row, "Email", "email"),
                    phone=_get_field(row, "Phone", "phone", "Mobile", "PersonMobileNo"),
                    address_line1=str(_get_field(row, "Address1", "address_line1", default="Registered Office")),
                    city=str(_get_field(row, "City", "city", default="New Delhi")),
                    state=state,
                    state_code=state_code.zfill(2),
                    pincode=str(_get_field(row, "Pincode", "pincode", "TDSPinCode", default="110001"))[:6],
                    is_active=True,
                )
                session.add(party)
                imported_count += 1

        return imported_count

    @classmethod
    def create_opening_balance_journal(
        cls,
        session: Session,
        tenant_id: UUID,
        accounts_data: List[Dict[str, Any]],
        account_map: Dict[str, UUID],
        as_of_date: date,
    ) -> Optional[JournalEntry]:
        """
        Creates a balanced Opening Balance General Ledger entry:
        Calculates all debit and credit balances, offsets any difference
        into 'Opening Balance Equity' so debits == credits strictly balances.
        """
        journal_lines: List[Tuple[UUID, Decimal, Decimal, str]] = []
        total_debit = Decimal("0.00")
        total_credit = Decimal("0.00")

        for row in accounts_data:
            name = str(_get_field(row, "Name", "name", default="")).strip()
            acc_id = account_map.get(name.lower())
            if not acc_id:
                continue

            op_bal = _parse_decimal(_get_field(row, "OpeningBalance", "opening_balance", "OpBal", default="0.00"))
            if op_bal == Decimal("0.00"):
                continue

            bal_type = str(_get_field(row, "BalanceType", "balance_type", default="")).upper()
            if "CR" in bal_type or bal_type == "CREDIT":
                debit = Decimal("0.00")
                credit = abs(op_bal)
            else:
                debit = abs(op_bal)
                credit = Decimal("0.00")

            journal_lines.append((acc_id, debit, credit, f"Opening balance for {name}"))
            total_debit += debit
            total_credit += credit

        if not journal_lines:
            return None

        # Calculate offset to guarantee SUM(debits) == SUM(credits)
        difference = total_debit - total_credit
        if difference != Decimal("0.00"):
            # Find or create Opening Balance Equity account
            equity_acc = session.exec(
                select(Account).where(
                    Account.tenant_id == tenant_id,
                    Account.name == "Opening Balance Equity",
                )
            ).first()

            if not equity_acc:
                equity_acc = Account(
                    tenant_id=tenant_id,
                    code="3999",
                    name="Opening Balance Equity",
                    account_type="Equity",
                    is_active=True,
                )
                session.add(equity_acc)
                session.flush()

            if difference > Decimal("0.00"):
                # Debits exceed credits: credit equity account
                journal_lines.append((equity_acc.id, Decimal("0.00"), difference, "Opening balance offset"))
                total_credit += difference
            else:
                # Credits exceed debits: debit equity account
                journal_lines.append((equity_acc.id, abs(difference), Decimal("0.00"), "Opening balance offset"))
                total_debit += abs(difference)

        # Create JournalEntry Header
        journal = JournalEntry(
            tenant_id=tenant_id,
            entry_number=f"OB-{as_of_date.strftime('%Y%m%d')}",
            entry_date=as_of_date,
            reference_type="OPENING_BALANCE",
            reference_id=tenant_id,
            total_debit=total_debit,
            total_credit=total_credit,
            narration="Opening Balance Migration Journal Entry",
        )
        session.add(journal)
        session.flush()

        # Create Journal Items & Update Balance Cache
        for acc_id, dr, cr, narr in journal_lines:
            item = JournalItem(
                tenant_id=tenant_id,
                journal_entry_id=journal.id,
                account_id=acc_id,
                debit=dr,
                credit=cr,
                narration=narr,
            )
            session.add(item)
            BalanceCacheService.record_movement(
                session=session,
                tenant_id=tenant_id,
                account_id=acc_id,
                entry_date=as_of_date,
                debit=dr,
                credit=cr,
            )

        return journal

    @classmethod
    def import_all(
        cls,
        session: Session,
        tenant_id: UUID,
        payload: Dict[str, Any],
        as_of_date: Optional[date] = None,
    ) -> Dict[str, Any]:
        """
        Orchestrates full migration payload import:
        units -> items -> accounts -> parties -> opening balance journal.
        """
        as_of_date = as_of_date or date.today()

        # 1. Units
        raw_units = payload.get("units", [])
        unit_map: Dict[str, str] = {}
        for u in raw_units:
            code = str(_get_field(u, "Code", "code", default=""))
            name = str(_get_field(u, "Name", "name", default=""))
            if code and name:
                unit_map[code] = cls.normalize_unit(name)
                unit_map[name] = cls.normalize_unit(name)

        # 2. Items & Inventory
        raw_items = payload.get("items", [])
        items_count, _ = cls.import_items(session, tenant_id, raw_items, unit_map)

        # 3. Chart of Accounts
        raw_accounts = payload.get("accounts", [])
        accounts_count, account_map = cls.import_accounts(session, tenant_id, raw_accounts)

        # 4. Parties
        raw_parties = payload.get("parties", [])
        parties_count = cls.import_parties(session, tenant_id, raw_parties)

        # 5. Opening Balances
        journal = cls.create_opening_balance_journal(
            session=session,
            tenant_id=tenant_id,
            accounts_data=raw_accounts,
            account_map=account_map,
            as_of_date=as_of_date,
        )

        session.commit()

        return {
            "status": "COMPLETED",
            "accounts_imported": accounts_count,
            "items_imported": items_count,
            "parties_imported": parties_count,
            "opening_journal_id": journal.id if journal else None,
        }

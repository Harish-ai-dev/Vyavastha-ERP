"""
Accounting Service enforcing double-entry balance and role-based posting.
Strictly adheres to Hard Rule 4 (role-based accounts) and Hard Rule 9 (balanced journals).
"""

from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Dict, List, Optional
from uuid import UUID, uuid4
from sqlalchemy import func
from nomo.db import Session, select

from core.base.service import BaseService
from core.exceptions import EntityNotFoundException, UnbalancedJournalException
from modules.accounting.models import JournalEntry, JournalItem
from modules.accounting.repository import JournalEntryRepository, JournalItemRepository
from modules.accounting.schemas import (
    AccountBalanceResponse,
    JournalEntryCreate,
    JournalEntryResponse,
    JournalItemInput,
    JournalItemResponse,
)
from modules.tenants.models import Account, AccountRoleMapping


class AccountingService(BaseService[JournalEntry]):
    def __init__(self, session: Session):
        self.session = session
        self.entry_repo = JournalEntryRepository(session)
        self.item_repo = JournalItemRepository(session)
        super().__init__(self.entry_repo)

    def resolve_account_id_by_role(self, tenant_id: UUID, role: str) -> UUID:
        """Looks up account ID by posting role (Hard Rule 4)."""
        stmt = select(AccountRoleMapping).where(
            AccountRoleMapping.tenant_id == tenant_id,
            AccountRoleMapping.role == role.lower(),
        )
        mapping = self.session.exec(stmt).first()
        if not mapping:
            raise EntityNotFoundException(
                resource="AccountRoleMapping",
                identifier=f"role '{role}' for tenant {tenant_id}",
            )
        return mapping.account_id

    def post_journal(
        self,
        tenant_id: UUID,
        entry_date: date,
        reference_type: str,
        reference_id: UUID,
        narration: str,
        items: List[JournalItemInput],
    ) -> JournalEntry:
        """
        Creates a balanced General Ledger journal entry adhering to Hard Rule 9.
        Validates total_debit == total_credit; raises UnbalancedJournalException on mismatch.
        """
        total_debit = Decimal("0.00")
        total_credit = Decimal("0.00")
        resolved_items = []

        for item in items:
            account_id = item.account_id
            if not account_id and item.account_role:
                account_id = self.resolve_account_id_by_role(tenant_id, item.account_role)

            if not account_id:
                raise ValueError("Each journal item must specify either an account_id or an account_role.")

            total_debit += item.debit
            total_credit += item.credit
            resolved_items.append((account_id, item.debit, item.credit, item.narration))

        # Hard Rule 9: Every journal must balance before commit
        if total_debit != total_credit:
            raise UnbalancedJournalException(
                total_debit=total_debit,
                total_credit=total_credit,
            )

        # Generate entry number sequence
        now = datetime.now(timezone.utc)
        count_stmt = select(func.count(JournalEntry.id)).where(JournalEntry.tenant_id == tenant_id)
        current_count = self.session.exec(count_stmt).first() or 0
        entry_number = f"JV/{now.year}/{current_count + 1:04d}"

        entry = JournalEntry(
            id=uuid4(),
            tenant_id=tenant_id,
            entry_number=entry_number,
            entry_date=entry_date,
            reference_type=reference_type,
            reference_id=reference_id,
            narration=narration,
            total_debit=total_debit,
            total_credit=total_credit,
        )
        self.entry_repo.add(entry)

        for account_id, debit, credit, line_memo in resolved_items:
            j_item = JournalItem(
                id=uuid4(),
                tenant_id=tenant_id,
                journal_entry_id=entry.id,
                account_id=account_id,
                debit=debit,
                credit=credit,
                narration=line_memo,
            )
            self.item_repo.add(j_item)

        return entry

    def get_journal_entry_with_items(
        self, entry_id: UUID, tenant_id: Optional[UUID] = None
    ) -> JournalEntryResponse:
        entry = self.get_by_id(entry_id, tenant_id=tenant_id)
        items = self.item_repo.list_by_journal_entry(entry_id)
        acct_stmt = select(Account).where(Account.tenant_id == entry.tenant_id)
        acct_map = {a.id: a for a in self.session.exec(acct_stmt).all()}
        return JournalEntryResponse(
            id=entry.id,
            tenant_id=entry.tenant_id,
            entry_number=entry.entry_number,
            entry_date=entry.entry_date,
            reference_type=entry.reference_type,
            reference_id=entry.reference_id,
            narration=entry.narration,
            total_debit=entry.total_debit,
            total_credit=entry.total_credit,
            items=[
                JournalItemResponse(
                    id=it.id,
                    account_id=it.account_id,
                    account_code=acct_map[it.account_id].code if it.account_id in acct_map else None,
                    account_name=acct_map[it.account_id].name if it.account_id in acct_map else None,
                    debit=it.debit,
                    credit=it.credit,
                    narration=it.narration,
                )
                for it in items
            ],
            created_at=entry.created_at,
        )

    def get_trial_balance(self, tenant_id: UUID) -> List[AccountBalanceResponse]:
        """Calculates ledger balances across all active accounts."""
        stmt = select(Account).where(Account.tenant_id == tenant_id, Account.is_active == True)
        accounts = list(self.session.exec(stmt).all())

        # Load role mappings
        role_stmt = select(AccountRoleMapping).where(AccountRoleMapping.tenant_id == tenant_id)
        role_map = {m.account_id: m.role for m in self.session.exec(role_stmt).all()}

        results = []
        for acc in accounts:
            items = self.item_repo.list_by_account(acc.id)
            total_deb = sum((it.debit for it in items), Decimal("0.00"))
            total_cred = sum((it.credit for it in items), Decimal("0.00"))

            # Standard asset/expense vs liability/equity/income normal balance
            if acc.account_type.upper() in ("ASSET", "EXPENSE"):
                net_balance = total_deb - total_cred
            else:
                net_balance = total_cred - total_deb

            results.append(
                AccountBalanceResponse(
                    account_id=acc.id,
                    code=acc.code,
                    name=acc.name,
                    account_type=acc.account_type,
                    role=role_map.get(acc.id),
                    total_debit=total_deb,
                    total_credit=total_cred,
                    balance=net_balance,
                )
            )

        return results


__all__ = ["AccountingService"]

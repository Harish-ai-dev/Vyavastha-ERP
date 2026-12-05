"""
Accounting Repositories for General Ledger Journal Entries and Items.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, select
from core.base.repository import BaseRepository
from modules.accounting.models import JournalEntry, JournalItem


class JournalEntryRepository(BaseRepository[JournalEntry]):
    def __init__(self, session: Session):
        super().__init__(session, JournalEntry)

    def list_entries(
        self,
        tenant_id: Optional[UUID] = None,
        reference_type: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[JournalEntry]:
        stmt = select(JournalEntry)
        if tenant_id:
            stmt = stmt.where(JournalEntry.tenant_id == tenant_id)
        if reference_type:
            stmt = stmt.where(JournalEntry.reference_type == reference_type)
        stmt = stmt.order_by(JournalEntry.entry_date.desc()).offset(offset).limit(limit)
        return list(self.session.exec(stmt).all())

    def get_by_reference(
        self, reference_type: str, reference_id: UUID, tenant_id: Optional[UUID] = None
    ) -> Optional[JournalEntry]:
        stmt = select(JournalEntry).where(
            JournalEntry.reference_type == reference_type,
            JournalEntry.reference_id == reference_id,
        )
        if tenant_id:
            stmt = stmt.where(JournalEntry.tenant_id == tenant_id)
        return self.session.exec(stmt).first()


class JournalItemRepository(BaseRepository[JournalItem]):
    def __init__(self, session: Session):
        super().__init__(session, JournalItem)

    def list_by_journal_entry(self, journal_entry_id: UUID) -> List[JournalItem]:
        stmt = select(JournalItem).where(JournalItem.journal_entry_id == journal_entry_id)
        return list(self.session.exec(stmt).all())

    def list_by_account(self, account_id: UUID) -> List[JournalItem]:
        stmt = select(JournalItem).where(JournalItem.account_id == account_id)
        return list(self.session.exec(stmt).all())


__all__ = ["JournalEntryRepository", "JournalItemRepository"]

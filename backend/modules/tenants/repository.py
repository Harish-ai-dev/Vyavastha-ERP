"""
Tenant, Membership, Number Series, and Chart of Accounts Repositories.
Inherits from core.base.repository.BaseRepository adhering to Hard Rule 10.
"""

from typing import List, Optional
from uuid import UUID
from nomo.db import Session, select
from core.base.repository import BaseRepository
from modules.tenants.models import (
    Account,
    AccountRoleMapping,
    NumberSeries,
    Tenant,
    TenantMembership,
)


class TenantRepository(BaseRepository[Tenant]):
    def __init__(self, session: Session):
        super().__init__(session, Tenant)

    def get_by_pan(self, pan: str) -> Optional[Tenant]:
        stmt = select(Tenant).where(Tenant.pan == pan)
        return self.session.exec(stmt).first()

    def get_by_tenant_id(self, tenant_id: UUID) -> Optional[Tenant]:
        stmt = select(Tenant).where(Tenant.id == tenant_id)
        return self.session.exec(stmt).first()


class MembershipRepository(BaseRepository[TenantMembership]):
    def __init__(self, session: Session):
        super().__init__(session, TenantMembership)

    def get_by_user_id(self, user_id: UUID) -> List[TenantMembership]:
        stmt = select(TenantMembership).where(
            TenantMembership.user_id == user_id,
            TenantMembership.is_active == True,
        )
        return list(self.session.exec(stmt).all())

    def get_user_membership(self, user_id: UUID, tenant_id: UUID) -> Optional[TenantMembership]:
        stmt = select(TenantMembership).where(
            TenantMembership.user_id == user_id,
            TenantMembership.tenant_id == tenant_id,
            TenantMembership.is_active == True,
        )
        return self.session.exec(stmt).first()


class NumberSeriesRepository(BaseRepository[NumberSeries]):
    def __init__(self, session: Session):
        super().__init__(session, NumberSeries)

    def get_by_doc_type(self, tenant_id: UUID, doc_type: str) -> Optional[NumberSeries]:
        stmt = select(NumberSeries).where(
            NumberSeries.tenant_id == tenant_id,
            NumberSeries.doc_type == doc_type,
        )
        return self.session.exec(stmt).first()


class AccountRepository(BaseRepository[Account]):
    def __init__(self, session: Session):
        super().__init__(session, Account)

    def get_by_code(self, tenant_id: UUID, code: str) -> Optional[Account]:
        stmt = select(Account).where(
            Account.tenant_id == tenant_id,
            Account.code == code,
        )
        return self.session.exec(stmt).first()


class AccountRoleMappingRepository(BaseRepository[AccountRoleMapping]):
    def __init__(self, session: Session):
        super().__init__(session, AccountRoleMapping)

    def get_by_role(self, tenant_id: UUID, role: str) -> Optional[AccountRoleMapping]:
        stmt = select(AccountRoleMapping).where(
            AccountRoleMapping.tenant_id == tenant_id,
            AccountRoleMapping.role == role,
        )
        return self.session.exec(stmt).first()

    def list_mappings(self, tenant_id: UUID) -> List[AccountRoleMapping]:
        stmt = select(AccountRoleMapping).where(
            AccountRoleMapping.tenant_id == tenant_id
        )
        return list(self.session.exec(stmt).all())


__all__ = [
    "TenantRepository",
    "MembershipRepository",
    "NumberSeriesRepository",
    "AccountRepository",
    "AccountRoleMappingRepository",
]

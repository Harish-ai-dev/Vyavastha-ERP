"""
Tenant Service implementing idempotent organization setup and statutory gating.
Strictly adheres to Hard Rule 1, 2, 3, 4, 7, 8, and 10.
"""

from datetime import datetime, timezone
import json
from typing import List, Optional
from uuid import UUID, uuid4
from sqlalchemy import text
from nomo.db import Session

from core.base.service import BaseService
from core.exceptions import StatutoryValidationException
from core.security import Principal, normalize_role_str
from modules.tenants.coa_template import STANDARD_COA_TEMPLATE
from modules.tenants.models import (
    Account,
    AccountRoleMapping,
    NumberSeries,
    Tenant,
    TenantMembership,
)
from modules.tenants.repository import (
    AccountRepository,
    AccountRoleMappingRepository,
    MembershipRepository,
    NumberSeriesRepository,
    TenantRepository,
)
from modules.tenants.schemas import (
    MeResponse,
    NumberPreviewResponse,
    SetupRequest,
    SetupResponse,
)
from modules.tenants.statutory import (
    preview_number_pattern,
    validate_gstin_and_pan,
    validate_number_format,
    validate_pincode,
)


class TenantService(BaseService[Tenant]):
    """
    Service coordinating tenant setup lifecycle, statutory verification,
    and Chart of Accounts initialization.
    """

    def __init__(self, session: Session):
        self.session = session
        self.tenant_repo = TenantRepository(session)
        self.membership_repo = MembershipRepository(session)
        self.series_repo = NumberSeriesRepository(session)
        self.account_repo = AccountRepository(session)
        self.role_repo = AccountRoleMappingRepository(session)
        super().__init__(self.tenant_repo)

    def get_me(self, principal: Principal) -> MeResponse:
        """
        Implements Hard Rule 2:
        Evaluates setup status. If organization setup is incomplete, returns setup_required=True.
        """
        memberships = self.membership_repo.get_by_user_id(principal.user_id)
        if not memberships:
            if principal.tenant_id:
                tenant = self.tenant_repo.get_by_tenant_id(principal.tenant_id)
                if tenant and tenant.setup_completed_at:
                    return MeResponse(
                        user_id=principal.user_id,
                        tenant_id=tenant.id,
                        setup_required=False,
                        role=normalize_role_str(principal.role, default="owner"),
                        email=principal.email,
                        tenant={
                            "id": str(tenant.id),
                            "legal_name": tenant.legal_name,
                            "trade_name": tenant.trade_name,
                            "city": tenant.city,
                            "state": tenant.state,
                            "pincode": tenant.pincode,
                            "gstin": tenant.gstin,
                            "pan": tenant.pan,
                            "registration_type": tenant.registration_type,
                            "quotation_number_format": tenant.quotation_number_format,
                            "invoice_number_format": tenant.invoice_number_format,
                            "owner_name": tenant.owner_name,
                            "owner_designation": tenant.owner_designation,
                            "setup_completed_at": tenant.setup_completed_at.isoformat(),
                        },
                    )
            return MeResponse(
                user_id=principal.user_id,
                tenant_id=None,
                setup_required=True,
                role=None,
                email=principal.email,
                tenant=None,
            )

        membership = memberships[0]
        tenant = self.tenant_repo.get_by_tenant_id(membership.tenant_id)

        if not tenant or not tenant.setup_completed_at:
            resolved_role = normalize_role_str(principal.role or membership.role, default="owner")
            return MeResponse(
                user_id=principal.user_id,
                tenant_id=membership.tenant_id,
                setup_required=True,
                role=resolved_role,
                email=principal.email,
                tenant=None,
            )

        resolved_role = normalize_role_str(principal.role or membership.role, default="owner")
        return MeResponse(
            user_id=principal.user_id,
            tenant_id=tenant.id,
            setup_required=False,
            role=resolved_role,
            email=principal.email,
            tenant={
                "id": str(tenant.id),
                "legal_name": tenant.legal_name,
                "trade_name": tenant.trade_name,
                "city": tenant.city,
                "state": tenant.state,
                "pincode": tenant.pincode,
                "gstin": tenant.gstin,
                "pan": tenant.pan,
                "registration_type": tenant.registration_type,
                "quotation_number_format": tenant.quotation_number_format,
                "invoice_number_format": tenant.invoice_number_format,
                "owner_name": tenant.owner_name,
                "owner_designation": tenant.owner_designation,
                "setup_completed_at": tenant.setup_completed_at.isoformat(),
            },
        )

    def preview_number_format(self, pattern: str, seq: int = 1) -> NumberPreviewResponse:
        """Validates pattern and returns live formatted preview."""
        is_valid, preview, error = validate_number_format(pattern, "Pattern")
        rendered = preview or preview_number_pattern(pattern, seq)
        return NumberPreviewResponse(
            pattern=pattern,
            preview=rendered,
            is_valid=is_valid,
            length=len(rendered),
            error=error,
        )

    def execute_setup(self, principal: Principal, payload: SetupRequest) -> SetupResponse:
        """
        Executes organization setup in ONE atomic transaction adhering to Hard Rule 4:
        - Statutory validation (GSTIN, PAN, State, PIN, Number formats) -> 422 on failure.
        - Idempotent upsert of Tenant and Owner Membership.
        - Upsert of NumberSeries for Quotations and Sales Invoices.
        - Chart of Accounts seeding from data template and Account-Role mappings.
        - Sets setup_completed_at.
        """
        # 1. Statutory Validations
        errors = []
        errors.extend(validate_pincode(payload.pincode))
        errors.extend(
            validate_gstin_and_pan(
                gstin=payload.gstin,
                pan=payload.pan,
                state_name=payload.state,
                registration_type=payload.registration_type,
            )
        )

        valid_qt, qt_preview, qt_err = validate_number_format(
            payload.quotation_number_format, "quotation_number_format"
        )
        if not valid_qt:
            errors.append({"field": "quotation_number_format", "message": qt_err or "Invalid quotation format."})

        valid_inv, inv_preview, inv_err = validate_number_format(
            payload.invoice_number_format, "invoice_number_format"
        )
        if not valid_inv:
            errors.append({"field": "invoice_number_format", "message": inv_err or "Invalid invoice format."})

        if errors:
            raise StatutoryValidationException(
                detail="GST statutory validation failed. Please correct the invalid fields.",
                field_errors=errors,
            )

        # 2. Resolve or Allocate Tenant ID for Idempotency
        # Check if user already owns a tenant membership
        existing_memberships = self.membership_repo.get_by_user_id(principal.user_id)
        if existing_memberships:
            tenant_id = existing_memberships[0].tenant_id
        else:
            # Check by PAN in tenant table
            existing_tenant = self.tenant_repo.get_by_pan(payload.pan.strip().upper())
            tenant_id = existing_tenant.id if existing_tenant else uuid4()

        # Hard Rule 7: Bind tenant_id to the exact same session transaction
        self.session.execute(
            text("SELECT set_config('app.tenant_id', :t, true)"),
            {"t": str(tenant_id)},
        )

        now = datetime.now(timezone.utc)

        # 3. Upsert Tenant Entity
        tenant = self.tenant_repo.get_by_tenant_id(tenant_id)
        if not tenant:
            tenant = Tenant(
                id=tenant_id,
                tenant_id=tenant_id,
                legal_name=payload.legal_name.strip(),
                trade_name=payload.trade_name.strip() if payload.trade_name else None,
                address_line1=payload.address_line1.strip(),
                address_line2=payload.address_line2.strip() if payload.address_line2 else None,
                city=payload.city.strip(),
                state=payload.state.strip(),
                pincode=payload.pincode.strip(),
                registration_type=payload.registration_type.strip().upper(),
                gstin=payload.gstin.strip().upper() if payload.gstin else None,
                pan=payload.pan.strip().upper(),
                financial_year_start=payload.financial_year_start,
                books_start_date=payload.books_start_date,
                quotation_number_format=payload.quotation_number_format.strip(),
                invoice_number_format=payload.invoice_number_format.strip(),
                owner_name=payload.owner_name.strip(),
                owner_designation=payload.owner_designation.strip(),
                setup_completed_at=now,
            )
            self.session.add(tenant)
        else:
            tenant.legal_name = payload.legal_name.strip()
            tenant.trade_name = payload.trade_name.strip() if payload.trade_name else None
            tenant.address_line1 = payload.address_line1.strip()
            tenant.address_line2 = payload.address_line2.strip() if payload.address_line2 else None
            tenant.city = payload.city.strip()
            tenant.state = payload.state.strip()
            tenant.pincode = payload.pincode.strip()
            tenant.registration_type = payload.registration_type.strip().upper()
            tenant.gstin = payload.gstin.strip().upper() if payload.gstin else None
            tenant.pan = payload.pan.strip().upper()
            tenant.financial_year_start = payload.financial_year_start
            tenant.books_start_date = payload.books_start_date
            tenant.quotation_number_format = payload.quotation_number_format.strip()
            tenant.invoice_number_format = payload.invoice_number_format.strip()
            tenant.owner_name = payload.owner_name.strip()
            tenant.owner_designation = payload.owner_designation.strip()
            tenant.setup_completed_at = now
            self.session.add(tenant)

        # 4. Upsert Tenant Membership (Owner)
        membership = self.membership_repo.get_user_membership(principal.user_id, tenant_id)
        if not membership:
            membership = TenantMembership(
                id=uuid4(),
                tenant_id=tenant_id,
                user_id=principal.user_id,
                role="owner",
                is_active=True,
            )
            self.session.add(membership)

        # 5. Upsert NumberSeries (Quotation & Sales Invoice)
        def upsert_series(doc_type: str, pattern: str):
            series = self.series_repo.get_by_doc_type(tenant_id, doc_type)
            prefix = pattern.split("{")[0] if "{" in pattern else pattern
            if not series:
                series = NumberSeries(
                    id=uuid4(),
                    tenant_id=tenant_id,
                    doc_type=doc_type,
                    format_pattern=pattern,
                    current_seq=0,
                    prefix=prefix,
                )
                self.session.add(series)
            else:
                series.format_pattern = pattern
                series.prefix = prefix
                self.session.add(series)

        upsert_series("QUOTATION", payload.quotation_number_format.strip())
        upsert_series("SALES_INVOICE", payload.invoice_number_format.strip())

        # 6. Seed Chart of Accounts and Role Mappings from Data Template
        roles_mapped: List[str] = []
        for template in STANDARD_COA_TEMPLATE:
            # Look up or create Account
            acc = self.account_repo.get_by_code(tenant_id, template["code"])
            if not acc:
                acc = Account(
                    id=uuid4(),
                    tenant_id=tenant_id,
                    code=template["code"],
                    name=template["name"],
                    account_type=template["account_type"],
                    is_active=True,
                )
                self.session.add(acc)
                self.session.flush()

            # Map Account Role (Hard Rule 4: posting uses roles, never names or IDs)
            role_mapping = self.role_repo.get_by_role(tenant_id, template["role"])
            if not role_mapping:
                role_mapping = AccountRoleMapping(
                    id=uuid4(),
                    tenant_id=tenant_id,
                    role=template["role"],
                    account_id=acc.id,
                )
                self.session.add(role_mapping)
            else:
                role_mapping.account_id = acc.id
                self.session.add(role_mapping)

            roles_mapped.append(template["role"])

        # 7. Immutable Audit Log Entry
        self.session.execute(
            text(
                """
                INSERT INTO audit_log (id, tenant_id, actor_id, action, resource_type, resource_id, payload)
                VALUES (:id, :tenant_id, :actor_id, :action, :resource_type, :resource_id, :payload)
                """
            ),
            {
                "id": str(uuid4()),
                "tenant_id": str(tenant_id),
                "actor_id": str(principal.user_id),
                "action": "TENANT_SETUP_COMMITTED",
                "resource_type": "tenant",
                "resource_id": str(tenant_id),
                "payload": json.dumps({"legal_name": payload.legal_name, "pan": payload.pan}),
            },
        )

        self.session.flush()

        return SetupResponse(
            setup_completed=True,
            tenant_id=tenant_id,
            legal_name=tenant.legal_name,
            gstin=tenant.gstin,
            pan=tenant.pan,
            quotation_preview=qt_preview or "",
            invoice_preview=inv_preview or "",
            roles_mapped=roles_mapped,
            setup_completed_at=now,
        )


__all__ = ["TenantService"]

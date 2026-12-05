"""
Party Service coordinating customer and vendor business rules.
"""

from decimal import Decimal
from typing import List, Optional
from uuid import UUID, uuid4
from nomo.db import Session

from core.base.service import BaseService
from core.exceptions import EntityNotFoundException, StatutoryValidationException
from modules.parties.models import Party
from modules.parties.repository import PartyRepository
from modules.parties.schemas import PartyCreate, PartyUpdate
from modules.parties.gstin_checksum import GstinChecksumValidator
from modules.tenants.statutory import validate_gstin_and_pan
from core.persistence import UniversalPersistenceGateway


class PartyService(BaseService[Party]):
    def __init__(self, session: Session):
        self.session = session
        self.party_repo = PartyRepository(session)
        super().__init__(self.party_repo)

    def create_party(self, tenant_id: UUID, payload: PartyCreate) -> Party:
        # 1. Validate GSTIN format & embedded PAN if present
        if payload.gstin:
            clean_gst = payload.gstin.strip().upper()
            pan = payload.pan or clean_gst[2:12]
            errors = validate_gstin_and_pan(
                gstin=clean_gst,
                pan=pan,
                state_name=payload.state,
                registration_type="REGULAR",
            )
            # 2. Statutory Modulo 36 checksum verification
            if not errors and len(clean_gst) == 15:
                is_valid_chk, chk_msg = GstinChecksumValidator.verify(clean_gst)
                if not is_valid_chk:
                    errors.append({"field": "gstin", "message": chk_msg})

            if errors:
                raise StatutoryValidationException(
                    detail="Party GSTIN statutory validation failed.",
                    field_errors=errors,
                )

        party = Party(
            id=uuid4(),
            tenant_id=tenant_id,
            party_type=payload.party_type.upper(),
            legal_name=payload.legal_name.strip(),
            trade_name=payload.trade_name.strip() if payload.trade_name else None,
            gstin=payload.gstin.strip().upper() if payload.gstin else None,
            pan=payload.pan.strip().upper() if payload.pan else (payload.gstin[2:12].upper() if payload.gstin else None),
            email=payload.email.strip() if payload.email else None,
            phone=payload.phone.strip() if payload.phone else None,
            contact_person=payload.contact_person.strip() if payload.contact_person else None,
            mobile=payload.mobile.strip() if payload.mobile else None,
            website=payload.website.strip() if payload.website else None,
            address_line1=payload.address_line1.strip(),
            address_line2=payload.address_line2.strip() if payload.address_line2 else None,
            city=payload.city.strip(),
            state=payload.state.strip(),
            state_code=payload.state_code.strip(),
            pincode=payload.pincode.strip(),
            credit_limit=payload.credit_limit or Decimal("0.00"),
            credit_days=payload.credit_days if payload.credit_days is not None else 30,
            opening_balance=payload.opening_balance or Decimal("0.00"),
            current_balance=payload.opening_balance or Decimal("0.00"),
            bank_name=payload.bank_name.strip() if payload.bank_name else None,
            bank_acc_no=payload.bank_acc_no.strip() if payload.bank_acc_no else None,
            bank_ifsc=payload.bank_ifsc.strip().upper() if payload.bank_ifsc else None,
            bank_branch=payload.bank_branch.strip() if payload.bank_branch else None,
            upi_id=payload.upi_id.strip() if payload.upi_id else None,
            notes=payload.notes.strip() if payload.notes else None,
            is_active=True,
        )

        self.party_repo.add(party)
        return party

    def update_party(self, party_id: UUID, payload: PartyUpdate, tenant_id: Optional[UUID] = None) -> Party:
        party = self.get_by_id(party_id, tenant_id=tenant_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(party, field, value)
        self.session.add(party)
        self.session.flush()
        return party

    def deactivate_party(self, party_id: UUID, tenant_id: Optional[UUID] = None) -> dict:
        party = self.get_by_id(party_id, tenant_id=tenant_id)
        party.is_active = False
        self.session.add(party)
        self.session.flush()
        return {"ok": True, "id": str(party_id), "status": "deleted"}

    def get_next_party_code(self, tenant_id: UUID, party_type: str = "Customer") -> str:
        prefix = "SUPP" if party_type.strip().lower() in ("supplier", "vendor", "creditor") else "PART"
        existing = self.party_repo.list_by_type(tenant_id=tenant_id, limit=1000)
        return f"{prefix}-{len(existing) + 1:04d}"

    def list_parties(
        self,
        tenant_id: Optional[UUID] = None,
        party_type: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Party]:
        return self.party_repo.list_by_type(
            tenant_id=tenant_id, party_type=party_type, search=search, limit=limit, offset=offset
        )


__all__ = ["PartyService"]

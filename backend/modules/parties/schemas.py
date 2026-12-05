"""
Request and Response Schemas for Parties (Customers and Vendors).
"""

from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, Optional
from uuid import UUID
from pydantic import BaseModel, Field, ConfigDict, computed_field, model_validator


_STATE_CODE_DEFAULTS = {
    "ANDHRA PRADESH": "37", "ARUNACHAL PRADESH": "12", "ASSAM": "18", "BIHAR": "10",
    "CHHATTISGARH": "22", "GOA": "30", "GUJARAT": "24", "HARYANA": "06",
    "HIMACHAL PRADESH": "02", "JHARKHAND": "20", "KARNATAKA": "29", "KERALA": "32",
    "MADHYA PRADESH": "23", "MAHARASHTRA": "27", "MANIPUR": "14", "MEGHALAYA": "17",
    "MIZORAM": "15", "NAGALAND": "13", "ODISHA": "21", "PUNJAB": "03",
    "RAJASTHAN": "08", "SIKKIM": "11", "TAMIL NADU": "33", "TELANGANA": "36",
    "TRIPURA": "16", "UTTAR PRADESH": "09", "UTTARAKHAND": "05", "WEST BENGAL": "19",
    "DELHI": "07", "JAMMU & KASHMIR": "01", "JAMMU AND KASHMIR": "01", "CHANDIGARH": "04",
    "LADAKH": "38", "PUDUCHERRY": "34",
}


def _normalize_party_input(data: Dict[str, Any], is_update: bool = False) -> Dict[str, Any]:
    """Normalize canonical and legacy party payload aliases uniformly."""
    if not isinstance(data, dict):
        return data
    d = dict(data)
    if not d.get("legal_name"):
        d["legal_name"] = d.get("party_name") or d.get("name") or d.get("company")
    if not d.get("trade_name") and d.get("company"):
        d["trade_name"] = d.get("company")
    if not d.get("gstin"):
        d["gstin"] = d.get("gst_no") or None
    if not d.get("pan"):
        d["pan"] = d.get("pan_no") or d.get("pan_number") or None
    if not d.get("phone"):
        d["phone"] = d.get("mobile_number") or d.get("mobile") or None
    if not d.get("email"):
        d["email"] = d.get("email_address") or None
    if not d.get("address_line1"):
        d["address_line1"] = d.get("address") or d.get("billing_address")
    if not d.get("address_line2") and d.get("address_2"):
        d["address_line2"] = d.get("address_2")
    if not d.get("state") and d.get("state_name"):
        d["state"] = d.get("state_name")
    if not d.get("pincode") and d.get("pin_code"):
        d["pincode"] = str(d.get("pin_code"))
    if not d.get("bank_acc_no") and d.get("bank_ac_no"):
        d["bank_acc_no"] = d.get("bank_ac_no")
    if not d.get("bank_ifsc") and d.get("ifsc_code"):
        d["bank_ifsc"] = d.get("ifsc_code")
    if not d.get("bank_branch") and d.get("branch"):
        d["bank_branch"] = d.get("branch")

    if "party_type" in d and isinstance(d["party_type"], str):
        pt = d["party_type"].strip().upper()
        if pt in ("SUPPLIER", "VENDOR", "CREDITOR"):
            d["party_type"] = "VENDOR"
        elif pt in ("CUSTOMER", "CLIENT", "DEBTOR"):
            d["party_type"] = "CUSTOMER"
        elif pt == "BOTH":
            d["party_type"] = "BOTH"

    if not is_update:
        if not d.get("state_code"):
            gst = str(d.get("gstin") or "").strip()
            if len(gst) >= 2 and gst[:2].isdigit():
                d["state_code"] = gst[:2]
            else:
                st_name = str(d.get("state") or "").strip().upper()
                d["state_code"] = _STATE_CODE_DEFAULTS.get(st_name, "27")
        if not d.get("address_line1"):
            d["address_line1"] = "Registered Office"
        if not d.get("city"):
            d["city"] = "Mumbai"
        if not d.get("state"):
            d["state"] = "Maharashtra"
        if not d.get("pincode"):
            d["pincode"] = "400001"
    return d


class PartyCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    party_type: str = Field(default="CUSTOMER", description="'CUSTOMER' | 'VENDOR' | 'BOTH'")
    legal_name: str = Field(..., min_length=2, max_length=200)
    trade_name: Optional[str] = Field(None, max_length=200)
    gstin: Optional[str] = Field(None, max_length=15)
    pan: Optional[str] = Field(None, max_length=10)
    email: Optional[str] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    mobile: Optional[str] = None
    website: Optional[str] = None
    address_line1: str = Field(..., min_length=2)
    address_line2: Optional[str] = None
    city: str = Field(..., min_length=2)
    state: str = Field(..., min_length=2)
    state_code: str = Field(..., min_length=2, max_length=2)
    pincode: str = Field(..., min_length=6, max_length=6)
    credit_limit: Optional[Decimal] = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    credit_days: Optional[int] = Field(default=30, ge=0)
    opening_balance: Optional[Decimal] = Decimal("0.00")
    bank_name: Optional[str] = None
    bank_acc_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    upi_id: Optional[str] = None
    notes: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def coerce_aliases(cls, data: Any) -> Any:
        return _normalize_party_input(data, is_update=False)


class PartyUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    party_type: Optional[str] = None
    legal_name: Optional[str] = None
    trade_name: Optional[str] = None
    gstin: Optional[str] = None
    pan: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    mobile: Optional[str] = None
    website: Optional[str] = None
    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    state_code: Optional[str] = None
    pincode: Optional[str] = None
    credit_limit: Optional[Decimal] = None
    credit_days: Optional[int] = None
    opening_balance: Optional[Decimal] = None
    bank_name: Optional[str] = None
    bank_acc_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    upi_id: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

    @model_validator(mode="before")
    @classmethod
    def coerce_aliases(cls, data: Any) -> Any:
        return _normalize_party_input(data, is_update=True)


class PartyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    tenant_id: UUID
    party_type: str
    legal_name: str
    trade_name: Optional[str] = None
    gstin: Optional[str] = None
    pan: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    contact_person: Optional[str] = None
    mobile: Optional[str] = None
    website: Optional[str] = None
    address_line1: str
    address_line2: Optional[str] = None
    city: str
    state: str
    state_code: str
    pincode: str
    credit_limit: Decimal = Decimal("0.00")
    credit_days: int = 30
    opening_balance: Decimal = Decimal("0.00")
    current_balance: Decimal = Decimal("0.00")
    bank_name: Optional[str] = None
    bank_acc_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    upi_id: Optional[str] = None
    notes: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @computed_field
    @property
    def name(self) -> str:
        return self.legal_name

    @computed_field
    @property
    def party_name(self) -> str:
        return self.legal_name

    @computed_field
    @property
    def company(self) -> str:
        return self.trade_name or self.legal_name

    @computed_field
    @property
    def gst_no(self) -> Optional[str]:
        return self.gstin

    @computed_field
    @property
    def pan_no(self) -> Optional[str]:
        return self.pan

    @computed_field
    @property
    def state_name(self) -> str:
        return self.state

    @computed_field
    @property
    def pin_code(self) -> str:
        return self.pincode

    @computed_field
    @property
    def party_code(self) -> str:
        prefix = "SUPP" if self.party_type.upper() == "VENDOR" else "PART"
        return f"{prefix}-{str(self.id).split('-')[0].upper()[:4]}"


__all__ = ["PartyCreate", "PartyUpdate", "PartyResponse"]

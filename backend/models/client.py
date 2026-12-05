"""Client & Party Master model."""
from typing import Optional, Any
from nomo.db import NomoModel, NomoSchema, Field
from pydantic import model_validator


class Client(NomoModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    party_type: str = Field(default="Customer")  # Customer / Supplier / Both
    party_code: str = Field(default="", index=True)
    company: str = Field(default="")
    group_name: str = Field(default="Sundry Debtors")
    contact_person: str = Field(default="")
    phone: str = Field(default="")
    alt_phone: str = Field(default="")
    whatsapp_no: str = Field(default="")
    tel_no: str = Field(default="")
    fax: str = Field(default="")
    email: str = Field(default="")
    website: str = Field(default="")

    # Address Details
    address: str = Field(default="")  # Billing Address Line 1
    address_2: str = Field(default="")  # Billing Address Line 2
    address_3: str = Field(default="")  # Billing Address Line 3
    address_4: str = Field(default="")  # Billing Address Line 4
    city: str = Field(default="")
    state_name: str = Field(default="")
    state_code: str = Field(default="")
    country: str = Field(default="India")
    pin_code: str = Field(default="")
    billing_address: str = Field(default="")

    # Shipping Address Details
    shipping_same_as_billing: bool = Field(default=True)
    shipping_address_line1: str = Field(default="")
    shipping_address_line2: str = Field(default="")
    shipping_address_line3: str = Field(default="")
    shipping_address_line4: str = Field(default="")
    shipping_city: str = Field(default="")
    shipping_state: str = Field(default="")
    shipping_pincode: str = Field(default="")
    shipping_address: str = Field(default="")
    station: str = Field(default="")
    distance_km: float = Field(default=0.0)

    # Tax & Compliance
    type_of_dealer: str = Field(default="Registered Dealer")
    gst_no: str = Field(default="")
    pan_no: str = Field(default="")
    tds_applicable: bool = Field(default=False)
    tds_section: str = Field(default="")
    tax_category: str = Field(default="18% GST")
    aadhaar_no: str = Field(default="")
    tin: str = Field(default="")

    # Banking Details
    bank_name: str = Field(default="")
    account_holder_name: str = Field(default="")
    bank_ac_no: str = Field(default="")
    ifsc_code: str = Field(default="")
    branch: str = Field(default="")
    upi_id: str = Field(default="")
    swift_code: str = Field(default="")

    # Commercial Details
    payment_terms: str = Field(default="Net 30")
    credit_limit: float = Field(default=0.0)
    credit_days: int = Field(default=30)
    price_list: str = Field(default="Standard")
    currency: str = Field(default="INR")
    sales_representative: str = Field(default="")
    opening_balance: float = Field(default=0.0)
    balance_type: str = Field(default="Dr")

    # Other Details
    print_name: str = Field(default="")
    alias: str = Field(default="")
    transport: str = Field(default="")
    mode: str = Field(default="")
    notes: str = Field(default="")
    attachments: str = Field(default="[]")
    is_active: bool = Field(default=True)
    meta_data: str = Field(default="")
    super_user_id: Optional[int] = Field(default=None, foreign_key="user.id")


class ClientCreate(NomoSchema):
    name: Optional[str] = None
    party_name: Optional[str] = None
    party_type: str = "Customer"
    party_code: str = ""
    company: str = ""
    group_name: str = "Sundry Debtors"
    contact_person: str = ""
    contact_name: Optional[str] = None
    phone: str = ""
    contact_phone: Optional[str] = None
    alt_phone: str = ""
    whatsapp_no: str = ""
    tel_no: str = ""
    fax: str = ""
    email: str = ""
    contact_email: Optional[str] = None
    website: str = ""

    # Address
    address: str = ""
    billing_address: Optional[str] = None
    address_2: str = ""
    address_3: str = ""
    address_4: str = ""
    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    address_line3: Optional[str] = None
    address_line4: Optional[str] = None
    city: str = ""
    state_name: str = ""
    state_code: str = ""
    country: str = "India"
    pin_code: str = ""

    # Shipping Address
    shipping_same_as_billing: bool = True
    shipping_address_line1: str = ""
    shipping_address_line2: str = ""
    shipping_address_line3: str = ""
    shipping_address_line4: str = ""
    shipping_city: str = ""
    shipping_state: str = ""
    shipping_pincode: str = ""
    shipping_address: str = ""
    station: str = ""
    distance_km: float = 0.0

    # Tax & Compliance
    type_of_dealer: str = "Registered Dealer"
    gst_no: str = ""
    gstin: Optional[str] = None
    pan_no: str = ""
    pan_number: Optional[str] = None
    tds_applicable: bool = False
    tds_section: str = ""
    tax_category: str = "18% GST"
    aadhaar_no: str = ""
    tin: str = ""

    # Banking
    bank_name: str = ""
    account_holder_name: str = ""
    bank_ac_no: str = ""
    ifsc_code: str = ""
    branch: str = ""
    upi_id: str = ""
    swift_code: str = ""

    # Commercial
    payment_terms: str = "Net 30"
    credit_limit: float = 0.0
    credit_days: int = 30
    price_list: str = "Standard"
    currency: str = "INR"
    sales_representative: str = ""
    opening_balance: float = 0.0
    balance_type: str = "Dr"

    # Other
    print_name: str = ""
    alias: str = ""
    transport: str = ""
    mode: str = ""
    notes: str = ""
    attachments: str = "[]"
    is_active: bool = True
    meta_data: str = ""

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # Resolve name
            if not data.get("name") and data.get("party_name"):
                data["name"] = data["party_name"]
            elif not data.get("name"):
                data["name"] = data.get("company", "New Party")
            # Resolve GST
            if not data.get("gst_no") and data.get("gstin"):
                data["gst_no"] = data["gstin"]
            # Resolve contacts
            if not data.get("contact_person") and data.get("contact_name"):
                data["contact_person"] = data["contact_name"]
            if not data.get("phone") and data.get("contact_phone"):
                data["phone"] = data["contact_phone"]
            if not data.get("phone") and data.get("mobile_number"):
                data["phone"] = data["mobile_number"]
            if not data.get("alt_phone") and data.get("alternate_contact"):
                data["alt_phone"] = data["alternate_contact"]
            if not data.get("email") and data.get("contact_email"):
                data["email"] = data["contact_email"]
            if not data.get("email") and data.get("email_address"):
                data["email"] = data["email_address"]
            # Resolve address lines
            if data.get("address_line1"):
                data["address"] = data["address_line1"]
            if data.get("address_line2"):
                data["address_2"] = data["address_line2"]
            if data.get("address_line3"):
                data["address_3"] = data["address_line3"]
            if data.get("address_line4"):
                data["address_4"] = data["address_line4"]
            if not data.get("address") and data.get("billing_address"):
                data["address"] = data["billing_address"]
            if not data.get("billing_address") and data.get("address"):
                data["billing_address"] = data["address"]
            # Resolve PAN
            if not data.get("pan_no") and data.get("pan_number"):
                data["pan_no"] = data["pan_number"]
            # Resolve code
            if not data.get("party_code") and data.get("code"):
                data["party_code"] = data["code"]
            # Resolve notes
            if not data.get("notes") and data.get("remarks"):
                data["notes"] = data["remarks"]
        return data


class ClientUpdate(NomoSchema):
    name: Optional[str] = None
    party_name: Optional[str] = None
    party_type: Optional[str] = None
    party_code: Optional[str] = None
    company: Optional[str] = None
    group_name: Optional[str] = None
    contact_person: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    contact_phone: Optional[str] = None
    alt_phone: Optional[str] = None
    whatsapp_no: Optional[str] = None
    tel_no: Optional[str] = None
    fax: Optional[str] = None
    email: Optional[str] = None
    contact_email: Optional[str] = None
    website: Optional[str] = None

    # Address
    address: Optional[str] = None
    billing_address: Optional[str] = None
    address_2: Optional[str] = None
    address_3: Optional[str] = None
    address_4: Optional[str] = None
    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    address_line3: Optional[str] = None
    address_line4: Optional[str] = None
    city: Optional[str] = None
    state_name: Optional[str] = None
    state_code: Optional[str] = None
    country: Optional[str] = None
    pin_code: Optional[str] = None

    # Shipping Address
    shipping_same_as_billing: Optional[bool] = None
    shipping_address_line1: Optional[str] = None
    shipping_address_line2: Optional[str] = None
    shipping_address_line3: Optional[str] = None
    shipping_address_line4: Optional[str] = None
    shipping_city: Optional[str] = None
    shipping_state: Optional[str] = None
    shipping_pincode: Optional[str] = None
    shipping_address: Optional[str] = None
    station: Optional[str] = None
    distance_km: Optional[float] = None

    # Tax & Compliance
    type_of_dealer: Optional[str] = None
    gst_no: Optional[str] = None
    gstin: Optional[str] = None
    pan_no: Optional[str] = None
    pan_number: Optional[str] = None
    tds_applicable: Optional[bool] = None
    tds_section: Optional[str] = None
    tax_category: Optional[str] = None
    aadhaar_no: Optional[str] = None
    tin: Optional[str] = None

    # Banking
    bank_name: Optional[str] = None
    account_holder_name: Optional[str] = None
    bank_ac_no: Optional[str] = None
    ifsc_code: Optional[str] = None
    branch: Optional[str] = None
    upi_id: Optional[str] = None
    swift_code: Optional[str] = None

    # Commercial
    payment_terms: Optional[str] = None
    credit_limit: Optional[float] = None
    credit_days: Optional[int] = None
    price_list: Optional[str] = None
    currency: Optional[str] = None
    sales_representative: Optional[str] = None
    opening_balance: Optional[float] = None
    balance_type: Optional[str] = None

    # Other
    print_name: Optional[str] = None
    alias: Optional[str] = None
    transport: Optional[str] = None
    mode: Optional[str] = None
    notes: Optional[str] = None
    attachments: Optional[str] = None
    is_active: Optional[bool] = None
    meta_data: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def resolve_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict):
            if not data.get("name") and data.get("party_name"):
                data["name"] = data["party_name"]
            if not data.get("gst_no") and data.get("gstin"):
                data["gst_no"] = data["gstin"]
            if not data.get("contact_person") and data.get("contact_name"):
                data["contact_person"] = data["contact_name"]
            if not data.get("phone") and data.get("contact_phone"):
                data["phone"] = data["contact_phone"]
            if not data.get("phone") and data.get("mobile_number"):
                data["phone"] = data["mobile_number"]
            if not data.get("alt_phone") and data.get("alternate_contact"):
                data["alt_phone"] = data["alternate_contact"]
            if not data.get("email") and data.get("contact_email"):
                data["email"] = data["contact_email"]
            if not data.get("email") and data.get("email_address"):
                data["email"] = data["email_address"]
            # Resolve address lines
            if data.get("address_line1"):
                data["address"] = data["address_line1"]
            if data.get("address_line2"):
                data["address_2"] = data["address_line2"]
            if data.get("address_line3"):
                data["address_3"] = data["address_line3"]
            if data.get("address_line4"):
                data["address_4"] = data["address_line4"]
            if not data.get("address") and data.get("billing_address"):
                data["address"] = data["billing_address"]
            if not data.get("billing_address") and data.get("address"):
                data["billing_address"] = data["address"]
            if not data.get("pan_no") and data.get("pan_number"):
                data["pan_no"] = data["pan_number"]
            if not data.get("party_code") and data.get("code"):
                data["party_code"] = data["code"]
            if not data.get("notes") and data.get("remarks"):
                data["notes"] = data["remarks"]
        return data

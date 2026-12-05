"""Company settings model — aligned to DB schema."""
from typing import Optional
from nomo.db import NomoModel, NomoSchema, Field


class Company(NomoModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(default="My Company")
    email: str = Field(default="")
    mobile: str = Field(default="")
    mobile2: str = Field(default="")
    gst_no: str = Field(default="")
    address: str = Field(default="")
    city: str = Field(default="")
    state_name: str = Field(default="")
    state_code: str = Field(default="")
    pan_no: str = Field(default="")
    contact_person: str = Field(default="")
    logo_path: Optional[str] = Field(default=None)
    signature_path: Optional[str] = Field(default=None)
    
    # Quotation settings
    default_terms: str = Field(
        default="1. Validity: This quotation is valid for {validity_days} days from the date of issue.\n"
                "2. Payment Terms: 50% advance along with purchase order, and remaining 50% upon successful delivery/installation.\n"
                "3. Delivery: Goods/services will be delivered within 7-10 working days after receipt of purchase order and advance payment.\n"
                "4. Warranty: 12 months standard manufacturer warranty applies to hardware products, excluding physical or water damage.\n"
                "5. Taxes: GST is extra as applicable and indicated in the table."
    )
    default_salutation: str = Field(default="Dear Sir/Madam,")
    quote_prefix: str = Field(default="QT")
    quote_start_number: int = Field(default=1)
    quote_digit_count: int = Field(default=3)
    quote_include_year: bool = Field(default=True)
    quote_numbering_type: str = Field(default="Automatic")
    quote_renumber_frequency: str = Field(default="Never")
    quote_embed_year: str = Field(default="no")
    quote_year_separator: str = Field(default="-")
    quote_year_position: str = Field(default="prefix")
    quote_suffix: str = Field(default="")
    quote_fix_length: bool = Field(default=False)
    quote_padding_char: str = Field(default="0")

    # Sales Invoice settings
    invoice_prefix: str = Field(default="INV")
    invoice_start_number: int = Field(default=1)
    invoice_digit_count: int = Field(default=4)
    invoice_suffix: str = Field(default="")
    invoice_embed_year: str = Field(default="no")
    invoice_year_separator: str = Field(default="-")
    invoice_year_position: str = Field(default="prefix")
    invoice_renumber_frequency: str = Field(default="Never")
    default_invoice_terms: str = Field(
        default="1. Payment due within 15 days of invoice date.\n"
                "2. Goods once sold will not be taken back or exchanged.\n"
                "3. Interest @ 18% p.a. will be charged for overdue payments.\n"
                "4. Subject to local jurisdiction."
    )

    # Purchase Order settings
    po_prefix: str = Field(default="PO")
    po_start_number: int = Field(default=1)
    po_digit_count: int = Field(default=4)
    po_suffix: str = Field(default="")
    default_po_terms: str = Field(
        default="1. Delivery must be completed strictly within the agreed timeline.\n"
                "2. All items are subject to inspection and approval upon delivery.\n"
                "3. Invoice must reference this PO number."
    )

    # Sales Order settings
    so_prefix: str = Field(default="SO")
    so_start_number: int = Field(default=1)
    so_digit_count: int = Field(default=4)
    so_suffix: str = Field(default="")

    # JSON config for extended document types (Credit note, Debit note, Receipt, etc.)
    numbering_config: Optional[str] = Field(default="{}")

    subjects_list: Optional[str] = Field(
        default="Supply & Installation of IP CCTV Surveillance System,"
                "Annual Maintenance Contract (AMC),"
                "Supply of IT Hardware"
    )
    salutations_list: Optional[str] = Field(
        default="Dear Sir/Madam,\n"
                "To Whom It May Concern,\n"
                "Respected Sir,"
    )
    introductions_list: Optional[str] = Field(
        default="Thank you for giving us the opportunity to quote for your requirement. Please find below our best possible prices.\n"
                "We are pleased to submit our proposal for the aforementioned subject. Looking forward to your positive response."
    )
    quote_template_style: str = Field(default="standard")
    super_user_id: Optional[int] = Field(default=None, foreign_key="user.id")


class CompanyUpdate(NomoSchema):
    name: Optional[str] = None
    email: Optional[str] = None
    mobile: Optional[str] = None
    mobile2: Optional[str] = None
    gst_no: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state_name: Optional[str] = None
    state_code: Optional[str] = None
    pan_no: Optional[str] = None
    contact_person: Optional[str] = None
    logo_path: Optional[str] = None
    signature_path: Optional[str] = None
    
    # Quotation
    default_terms: Optional[str] = None
    default_salutation: Optional[str] = None
    quote_prefix: Optional[str] = None
    quote_start_number: Optional[int] = None
    quote_digit_count: Optional[int] = None
    quote_include_year: Optional[bool] = None
    quote_numbering_type: Optional[str] = None
    quote_renumber_frequency: Optional[str] = None
    quote_embed_year: Optional[str] = None
    quote_year_separator: Optional[str] = None
    quote_year_position: Optional[str] = None
    quote_suffix: Optional[str] = None
    quote_fix_length: Optional[bool] = None
    quote_padding_char: Optional[str] = None

    # Invoice
    invoice_prefix: Optional[str] = None
    invoice_start_number: Optional[int] = None
    invoice_digit_count: Optional[int] = None
    invoice_suffix: Optional[str] = None
    invoice_embed_year: Optional[str] = None
    invoice_year_separator: Optional[str] = None
    invoice_year_position: Optional[str] = None
    invoice_renumber_frequency: Optional[str] = None
    default_invoice_terms: Optional[str] = None

    # PO & SO
    po_prefix: Optional[str] = None
    po_start_number: Optional[int] = None
    po_digit_count: Optional[int] = None
    po_suffix: Optional[str] = None
    default_po_terms: Optional[str] = None
    so_prefix: Optional[str] = None
    so_start_number: Optional[int] = None
    so_digit_count: Optional[int] = None
    so_suffix: Optional[str] = None

    numbering_config: Optional[str] = None
    subjects_list: Optional[str] = None
    salutations_list: Optional[str] = None
    introductions_list: Optional[str] = None
    quote_template_style: Optional[str] = None

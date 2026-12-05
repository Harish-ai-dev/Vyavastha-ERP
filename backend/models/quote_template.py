"""QuoteTemplate model — stores per-user PDF layout and theme preferences."""
from typing import Optional
from nomo.db import NomoModel, NomoSchema, Field


class QuoteTemplate(NomoModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)

    # Theme
    primary_color: str = Field(default="#4F46E5")   # indigo
    accent_color: str = Field(default="#312E81")
    theme_name: str = Field(default="professional")  # professional | minimal | classic

    # Section toggles
    show_logo: bool = Field(default=True)
    show_salutation: bool = Field(default=True)
    show_introduction: bool = Field(default=True)
    show_scope_of_work: bool = Field(default=True)
    show_bank_details: bool = Field(default=False)
    show_signature_block: bool = Field(default=True)
    show_stamp_placeholder: bool = Field(default=False)

    # Column toggles for BOQ table
    boq_show_sku: bool = Field(default=False)
    boq_show_scope: bool = Field(default=True)
    boq_show_tax: bool = Field(default=False)

    # Custom footer text
    footer_text: str = Field(default="Thank you for your business!")

    # Bank details (shown only if show_bank_details=True)
    bank_name: str = Field(default="")
    bank_account_no: str = Field(default="")
    bank_ifsc: str = Field(default="")
    bank_branch: str = Field(default="")

    # Layout & formatting
    validity_days: int = Field(default=7)
    date_format: str = Field(default="DD-MM-YYYY")
    scope_max_items: int = Field(default=6)
    show_top_border: bool = Field(default=False)
    show_page_border: bool = Field(default=True)
    company_name_bold: bool = Field(default=True)

    # Advanced custom styling options
    header_style: str = Field(default="classic_left_right")  # "classic_left_right" | "centered"
    comp_name_color: str = Field(default="#2563eb")
    comp_name_font: str = Field(default="Helvetica-Bold")
    comp_name_size: float = Field(default=18)
    subject_color: str = Field(default="#0f172a")
    subject_font: str = Field(default="Helvetica-Bold")
    subject_size: float = Field(default=11)
    scope_heading_color: str = Field(default="#0f172a")
    scope_heading_font: str = Field(default="Helvetica-Bold")
    scope_heading_size: float = Field(default=10.5)
    heading_color: str = Field(default="#0f172a")
    heading_font: str = Field(default="Helvetica-Bold")
    heading_size: float = Field(default=10.5)
    body_text_size: float = Field(default=9.0)
    table_cell_size: float = Field(default=8.5)
    table_header_size: float = Field(default=9.0)

    # Powered By branding (PDF footer only)
    powered_by_text: str = Field(default="Powered by Vedavakya")
    powered_by_font: str = Field(default="Helvetica-Bold")
    powered_by_size: float = Field(default=18.0)
    powered_by_color: str = Field(default="#94a3b8")
    powered_by_align: str = Field(default="right")
    super_user_id: Optional[int] = Field(default=None, foreign_key="user.id")


class QuoteTemplateUpdate(NomoSchema):
    primary_color: Optional[str] = None
    accent_color: Optional[str] = None
    theme_name: Optional[str] = None
    show_logo: Optional[bool] = None
    show_salutation: Optional[bool] = None
    show_introduction: Optional[bool] = None
    show_scope_of_work: Optional[bool] = None
    show_bank_details: Optional[bool] = None
    show_signature_block: Optional[bool] = None
    show_stamp_placeholder: Optional[bool] = None
    boq_show_sku: Optional[bool] = None
    boq_show_scope: Optional[bool] = None
    boq_show_tax: Optional[bool] = None
    footer_text: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_no: Optional[str] = None
    bank_ifsc: Optional[str] = None
    bank_branch: Optional[str] = None
    validity_days: Optional[int] = None
    date_format: Optional[str] = None
    scope_max_items: Optional[int] = None
    show_top_border: Optional[bool] = None
    show_page_border: Optional[bool] = None
    company_name_bold: Optional[bool] = None

    header_style: Optional[str] = None
    comp_name_color: Optional[str] = None
    comp_name_font: Optional[str] = None
    comp_name_size: Optional[float] = None
    subject_color: Optional[str] = None
    subject_font: Optional[str] = None
    subject_size: Optional[float] = None
    scope_heading_color: Optional[str] = None
    scope_heading_font: Optional[str] = None
    scope_heading_size: Optional[float] = None
    heading_color: Optional[str] = None
    heading_font: Optional[str] = None
    heading_size: Optional[float] = None
    body_text_size: Optional[float] = None
    table_cell_size: Optional[float] = None
    table_header_size: Optional[float] = None

    # Powered By branding (PDF footer only)
    powered_by_text: Optional[str] = None
    powered_by_font: Optional[str] = None
    powered_by_size: Optional[float] = None
    powered_by_color: Optional[str] = None
    powered_by_align: Optional[str] = None

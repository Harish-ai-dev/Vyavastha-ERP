"""
proposal_model.py — Unified Proposal & Sales Booklet Document Model
Standard B1 document model: one data shape, many templates.
"""
from __future__ import annotations
import re
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from pydantic import BaseModel, Field


class ProposalItem(BaseModel):
    """Line item in the proposal solution and commercial bill of quantities."""
    s_no: int = 1
    name: str = ""
    description: str = ""
    image_url: Optional[str] = None
    hsn_sac: Optional[str] = None
    unit: str = "Nos"
    qty: float = 1.0
    rate: float = 0.0
    discount: float = 0.0  # percentage discount (0-100) or absolute
    tax_rate: float = 18.0  # GST %
    specs: List[str] = Field(default_factory=list)  # 3 to 5 bullet points

    @property
    def taxable_value(self) -> float:
        gross = self.qty * self.rate
        discount_val = gross * (self.discount / 100.0) if self.discount > 0 else 0.0
        return round(gross - discount_val, 2)

    @property
    def tax_amount(self) -> float:
        return round(self.taxable_value * (self.tax_rate / 100.0), 2)

    @property
    def total_value(self) -> float:
        return round(self.taxable_value + self.tax_amount, 2)


class ProposalPhase(BaseModel):
    """Phase in the project timeline and delivery execution schedule."""
    phase_number: int = 1
    phase_name: str = ""
    duration_weeks: str = ""
    deliverables: List[str] = Field(default_factory=list)
    milestone: Optional[str] = None


class ProposalTermGroup(BaseModel):
    """Categorized terms and conditions group."""
    category: str = "Commercial"  # Commercial, Delivery, Warranty, Liability
    terms: List[str] = Field(default_factory=list)


class PaymentMilestone(BaseModel):
    """Payment schedule milestone."""
    milestone: str = ""
    percentage: float = 0.0
    amount: Optional[float] = None
    due_trigger: str = ""


class Signatory(BaseModel):
    """Signatory in acceptance and authorization blocks."""
    name: str = ""
    title: str = ""
    role: str = "company"  # "company" or "client"
    signature_image: Optional[str] = None
    company_name: str = ""


class CompanyCompliance(BaseModel):
    """Verified company credentials and compliance registrations."""
    iso_cert_no: Optional[str] = None
    iso_expiry: Optional[str] = None
    mca_cin: Optional[str] = None
    msme_reg_no: Optional[str] = None
    years_in_business: Optional[int] = None
    projects_completed: Optional[int] = None
    clients_served: Optional[int] = None


class ProposalSection(BaseModel):
    """Configurable proposal section block."""
    id: str  # cover, cover_letter, about_us, understanding, scope, solution_specs, timeline, boq, commercial_summary, payment_bank, terms, why_us, signoff, annexures
    title: str
    enabled: bool = True
    order: int = 0
    content: Optional[str] = None
    custom_data: Optional[Dict[str, Any]] = None


class Proposal(BaseModel):
    """
    Unified Proposal Document Model (B1 Specification).
    One data shape, supporting multiple proposal types and layout themes.
    """
    type: str = "amc"  # supply | amc | turnkey_project | services | tender | custom
    theme: str = "classic_corporate"  # classic_corporate | modern_minimal | bold_tender
    is_draft: bool = False
    white_label_enabled: bool = False

    # Company Credentials
    company_name: str = ""
    company_trade_name: Optional[str] = None
    company_address: str = ""
    company_city: str = ""
    company_state_name: str = ""
    company_state_code: str = ""
    company_gstin: str = ""
    company_pan: str = ""
    company_email: str = ""
    company_phone: str = ""
    company_logo_path: Optional[str] = None

    # Client Credentials
    client_name: str = ""
    client_contact_person: str = ""
    client_address: str = ""
    client_city: str = ""
    client_state_name: str = ""
    client_state_code: str = ""
    client_gstin: str = ""  # Optional GSTIN. Omitted if client is unregistered or retail.

    # Proposal Metadata
    reference: str = ""  # e.g. "QT-2026-001" or "QT-2026-001-R2"
    revision: Optional[str] = None
    issue_date: str = ""  # "08 Oct 2026"
    validity_days: int = 30
    subject: str = ""

    # Editorial Sections
    cover_letter_text: Optional[str] = None
    about_us_text: Optional[str] = None
    understanding_text: Optional[str] = None

    # Scope of Work
    scope_inclusions: List[str] = Field(default_factory=list)
    scope_exclusions: List[str] = Field(default_factory=list)
    scope_phases: List[ProposalPhase] = Field(default_factory=list)

    # Solution & Specifications
    items: List[ProposalItem] = Field(default_factory=list)

    # Project Timeline
    phases: List[ProposalPhase] = Field(default_factory=list)

    # Terms & Payment
    terms: List[ProposalTermGroup] = Field(default_factory=list)
    payment_schedule: List[PaymentMilestone] = Field(default_factory=list)
    bank_details: Optional[Dict[str, str]] = None
    warranty_sla_text: Optional[str] = None

    # Value Add & Verification
    why_choose_us: List[str] = Field(default_factory=list)
    signatories: List[Signatory] = Field(default_factory=list)
    sections: List[ProposalSection] = Field(default_factory=list)
    compliance: CompanyCompliance = Field(default_factory=CompanyCompliance)

    # Financial Totals (computed or provided)
    tax_type: str = "IGST"  # "CGST_SGST" or "IGST"

    @property
    def validity_statement(self) -> str:
        """Rendered as: Valid for 30 days, until 07 Nov 2026."""
        try:
            dt = datetime.strptime(self.issue_date, "%d %b %Y")
        except Exception:
            dt = datetime.now()
        expiry_dt = dt + timedelta(days=self.validity_days)
        expiry_str = expiry_dt.strftime("%d %b %Y")
        return f"Valid for {self.validity_days} days, until {expiry_str}"

    @property
    def subtotal(self) -> float:
        return round(sum(it.taxable_value for it in self.items), 2)

    @property
    def total_tax(self) -> float:
        return round(sum(it.tax_amount for it in self.items), 2)

    @property
    def grand_total(self) -> float:
        return round(self.subtotal + self.total_tax, 2)

    @property
    def round_off(self) -> float:
        exact = self.subtotal + self.total_tax
        rounded = round(exact)
        return round(rounded - exact, 2)

    @property
    def rounded_grand_total(self) -> float:
        return float(round(self.subtotal + self.total_tax))

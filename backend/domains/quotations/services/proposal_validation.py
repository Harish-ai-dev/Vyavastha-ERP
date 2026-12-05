"""
proposal_validation.py — Pre-Export Validation Gate (B6 & B5 Specification)
Validates proposals before PDF generation, enforcing compliance and preventing
dummy/placeholder data from leaking into official corporate documents.
"""
import os
import re
from pathlib import Path
from typing import List, Dict, Any, Optional
from pydantic import BaseModel
from .proposal_model import Proposal

DUMMY_PATTERNS = [
    r"(?<!vyavastha)\.local\b",
    r"98765\s*43210",
    r"\blorem\b",
    r"\bipsum\b",
    r"\btbd\b",
    r"\bxxxx+\b",
    r"test@test\.com",
    r"0000000000",
]


class ValidationIssue(BaseModel):
    field: str
    message: str
    is_blocking: bool = True


class ValidationReport(BaseModel):
    is_valid: bool
    can_export_as_draft: bool
    blocking_errors: List[ValidationIssue] = []
    warnings: List[ValidationIssue] = []

    @property
    def has_blocking(self) -> bool:
        return len(self.blocking_errors) > 0


def validate_proposal(proposal: Proposal, allow_draft: bool = False) -> ValidationReport:
    """
    Executes the B6 Pre-Export Validation Gate checklist on a Proposal document.
    """
    blocking: List[ValidationIssue] = []
    warnings: List[ValidationIssue] = []

    # 1. Company Checks
    if not proposal.company_name or proposal.company_name.strip() in ("", "My Company", "Company"):
        blocking.append(ValidationIssue(field="company_name", message="Company legal name is required."))

    # B5: Dummy contact check
    for field_name, val in [
        ("company_email", proposal.company_email),
        ("company_phone", proposal.company_phone),
        ("company_address", proposal.company_address),
    ]:
        if val:
            for pat in DUMMY_PATTERNS:
                if re.search(pat, str(val), re.IGNORECASE):
                    blocking.append(ValidationIssue(
                        field=field_name,
                        message=f"Placeholder or dummy contact information detected in {field_name}: '{val}'"
                    ))
                    break

    # GSTIN check: if items have tax > 0, company GSTIN is mandatory
    has_tax = any(it.tax_rate > 0 for it in proposal.items)
    if has_tax and not proposal.company_gstin:
        blocking.append(ValidationIssue(
            field="company_gstin",
            message="Company GSTIN is missing while tax is applied to proposal items."
        ))

    # 2. Client Checks
    if not proposal.client_name or proposal.client_name.strip() == "":
        blocking.append(ValidationIssue(field="client_name", message="Client name is required."))

    if not proposal.client_address or proposal.client_address.strip() == "":
        blocking.append(ValidationIssue(field="client_address", message="Client billing address is required."))

    # 3. Item & Price Checks
    if not proposal.items or len(proposal.items) == 0:
        blocking.append(ValidationIssue(field="items", message="Proposal must contain at least one line item."))

    for idx, it in enumerate(proposal.items):
        if not it.name or it.name.strip() == "":
            blocking.append(ValidationIssue(field=f"items[{idx}].name", message=f"Item #{idx+1} is missing a product/service name."))
        if it.rate <= 0:
            blocking.append(ValidationIssue(field=f"items[{idx}].rate", message=f"Item #{idx+1} ('{it.name}') has zero or negative rate."))
        if it.qty <= 0:
            blocking.append(ValidationIssue(field=f"items[{idx}].qty", message=f"Item #{idx+1} ('{it.name}') has zero or negative quantity."))

        # B6: Description length cap warning (> 150 words)
        words = len((it.description or "").split())
        if words > 150:
            warnings.append(ValidationIssue(
                field=f"items[{idx}].description",
                message=f"Item #{idx+1} description is {words} words (exceeds recommended 150-word cap).",
                is_blocking=False
            ))

        # Check image path if given
        if it.image_url and isinstance(it.image_url, str) and not it.image_url.startswith(("http://", "https://")):
            cleaned = it.image_url.strip()
            if not os.path.exists(cleaned) and not (Path("uploads") / Path(cleaned).name).exists():
                warnings.append(ValidationIssue(
                    field=f"items[{idx}].image_url",
                    message=f"Image for item #{idx+1} not found at specified path: '{cleaned}'. A clean schematic badge will be used as fallback.",
                    is_blocking=False
                ))

    # 4. Validity & Reference Checks
    if proposal.validity_days <= 0:
        blocking.append(ValidationIssue(field="validity_days", message="Quotation validity days must be a positive integer."))

    if not proposal.reference or proposal.reference.strip() == "":
        blocking.append(ValidationIssue(field="reference", message="Quotation reference number is required."))

    # 5. Financial Totals Consistency Check
    calc_subtotal = round(sum(it.taxable_value for it in proposal.items), 2)
    calc_tax = round(sum(it.tax_amount for it in proposal.items), 2)
    expected_grand = round(calc_subtotal + calc_tax, 2)
    diff = abs(proposal.grand_total - expected_grand)
    if diff > 0.05:
        blocking.append(ValidationIssue(
            field="grand_total",
            message=f"Financial totals mismatch: computed grand total Rs. {expected_grand:,.2f} differs from declared total Rs. {proposal.grand_total:,.2f}."
        ))

    # 6. Warnings (Non-blocking)
    if not proposal.payment_schedule or len(proposal.payment_schedule) == 0:
        warnings.append(ValidationIssue(
            field="payment_schedule",
            message="No payment milestones defined. Standard payment terms will be recommended.",
            is_blocking=False
        ))

    has_comp_sig = any(s.role == "company" and s.name for s in proposal.signatories)
    if not has_comp_sig:
        warnings.append(ValidationIssue(
            field="signatories",
            message="No authorized company signatory specified.",
            is_blocking=False
        ))

    is_valid = len(blocking) == 0
    can_export = is_valid or allow_draft

    return ValidationReport(
        is_valid=is_valid,
        can_export_as_draft=can_export,
        blocking_errors=blocking,
        warnings=warnings
    )

"""
Fuzzy Bank Reconciliation Engine.
Addresses real-world bank feed issues: messy narrations, truncated client names,
UTR transaction reference extraction, and bank fee tolerance detection.
Includes Human-in-the-Loop review confidence scoring.
"""

import difflib
import re
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from pydantic import BaseModel, Field


class RawBankTransaction(BaseModel):
    transaction_id: str
    date: str
    amount: Decimal
    narration: str
    reference_no: Optional[str] = None


class CandidateInvoice(BaseModel):
    invoice_id: str
    client_name: str
    reference_no: Optional[str] = None
    amount_residual: Decimal


class ReconciliationMatchResult(BaseModel):
    matched_invoice_id: Optional[str] = None
    matched_client_name: Optional[str] = None
    confidence_score: float = 0.0
    match_type: str = "NO_MATCH"  # 'EXACT_UTR', 'EXACT_AMOUNT_FUZZY_NAME', 'FEE_TOLERANCE_MATCH', 'MANUAL_REQUIRED'
    suggested_bank_charge: Decimal = Field(default=Decimal("0.00"))
    extracted_utr: Optional[str] = None
    reasons: List[str] = Field(default_factory=list)
    requires_human_approval: bool = True


class FuzzyBankReconciliationEngine:
    """
    Intelligent heuristic engine for real-world Indian banking feeds (Axis, HDFC, ICICI, SBI).
    """

    UTR_REGEX = re.compile(r'\b[A-Z0-9]{16,22}\b', re.IGNORECASE)
    STOP_WORDS = {
        "neft", "rtgs", "imps", "cms", "transfer", "upi", "inf", "ref", "inb", "ach",
        "cr", "dr", "chq", "pvt", "ltd", "limited", "private", "corp", "corporation",
        "p2a", "p2p", "txn", "tax", "gst"
    }

    @classmethod
    def extract_utr(cls, narration: Optional[str]) -> Optional[str]:
        """Extracts 16-22 character Indian banking UTR reference numbers."""
        if not narration:
            return None
        match = cls.UTR_REGEX.search(narration)
        return match.group(0) if match else None

    @classmethod
    def clean_party_tokens(cls, text_input: Optional[str]) -> List[str]:
        """Strips punctuation and banking stop-words to isolate core commercial entity name tokens."""
        if not text_input:
            return []
        tokens = re.findall(r'[a-zA-Z0-9]+', text_input.lower())
        return [t for t in tokens if t not in cls.STOP_WORDS and not t.isdigit()]

    @classmethod
    def token_set_similarity(cls, str1: str, str2: str) -> float:
        """
        Computes token-set similarity ratio between 0.0 and 100.0.
        Recognizes abbreviations, prefix stems (e.g. tech -> technologies), and word reordering.
        """
        tokens1 = cls.clean_party_tokens(str1)
        tokens2 = cls.clean_party_tokens(str2)
        
        if not tokens1 or not tokens2:
            return difflib.SequenceMatcher(None, str1.lower().strip(), str2.lower().strip()).ratio() * 100.0

        # Match exact tokens or prefix stems (length >= 3)
        matches = 0
        for t1 in tokens1:
            for t2 in tokens2:
                if t1 == t2 or (len(t1) >= 3 and len(t2) >= 3 and (t1.startswith(t2) or t2.startswith(t1))):
                    matches += 1
                    break

        total_unique = len(set(tokens1).union(set(tokens2)))
        jaccard = (matches / total_unique) if total_unique > 0 else 0.0

        seq_ratio = difflib.SequenceMatcher(None, " ".join(sorted(tokens1)), " ".join(sorted(tokens2))).ratio()
        return (jaccard * 50.0) + (seq_ratio * 50.0) * 100.0 if (jaccard * 50.0 + seq_ratio * 50.0) <= 1.0 else (jaccard * 50.0 + seq_ratio * 50.0)

    @classmethod
    def match_transaction(
        cls,
        bank_tx: RawBankTransaction,
        pending_invoices: List[CandidateInvoice],
        fee_tolerance_limit: Decimal = Decimal("50.00")
    ) -> ReconciliationMatchResult:
        """
        Matches a raw bank statement entry against pending debtor invoices.
        """
        extracted_utr = cls.extract_utr(bank_tx.narration)
        
        candidates: List[Tuple[float, CandidateInvoice, str, Decimal, List[str]]] = []

        for inv in pending_invoices:
            score = 0.0
            reasons = []

            # 1. Exact UTR match (100% confidence)
            if extracted_utr and inv.reference_no and extracted_utr.lower() == inv.reference_no.lower():
                return ReconciliationMatchResult(
                    matched_invoice_id=inv.invoice_id,
                    matched_client_name=inv.client_name,
                    confidence_score=100.0,
                    match_type="EXACT_UTR",
                    suggested_bank_charge=Decimal("0.00"),
                    extracted_utr=extracted_utr,
                    reasons=["Exact statutory UTR reference number match"],
                    requires_human_approval=False
                )

            # 2. Party Name Similarity
            name_score = cls.token_set_similarity(bank_tx.narration, inv.client_name)
            if name_score >= 70.0:
                score += (name_score * 0.5)
                reasons.append(f"Client name similarity: {name_score:.1f}%")
            elif name_score >= 35.0:
                score += (name_score * 0.5)
                reasons.append(f"Partial client name similarity: {name_score:.1f}%")

            # 3. Amount Comparison & Fee Deductions
            amount_diff = (inv.amount_residual - bank_tx.amount).quantize(Decimal("0.01"))
            suggested_fee = Decimal("0.00")

            if amount_diff == Decimal("0.00"):
                score += 50.0
                reasons.append("Exact residual balance match")
            elif Decimal("0.00") < amount_diff <= fee_tolerance_limit:
                # Bank transfer charge deduction (IMPS/RTGS fee)
                score += 42.0
                suggested_fee = amount_diff
                reasons.append(f"Amount matches within ₹{amount_diff} standard bank fee tolerance")

            if score >= 50.0:
                candidates.append((score, inv, "FUZZY_MATCH", suggested_fee, reasons))

        if candidates:
            # Sort by highest confidence score
            candidates.sort(key=lambda c: c[0], reverse=True)
            best_score, best_inv, match_type, fee, reasons = candidates[0]

            requires_human = best_score < 98.0
            return ReconciliationMatchResult(
                matched_invoice_id=best_inv.invoice_id,
                matched_client_name=best_inv.client_name,
                confidence_score=round(best_score, 1),
                match_type=match_type if fee == Decimal("0.00") else "FEE_TOLERANCE_MATCH",
                suggested_bank_charge=fee,
                extracted_utr=extracted_utr,
                reasons=reasons,
                requires_human_approval=requires_human
            )

        return ReconciliationMatchResult(
            confidence_score=0.0,
            match_type="NO_MATCH",
            extracted_utr=extracted_utr,
            reasons=["No matching invoice found with sufficient confidence"],
            requires_human_approval=True
        )

    # Class method alias
    reconcile = match_transaction


__all__ = [
    "FuzzyBankReconciliationEngine",
    "RawBankTransaction",
    "CandidateInvoice",
    "ReconciliationMatchResult"
]

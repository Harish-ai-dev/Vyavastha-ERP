# Directory Scope & Strategic Plan: Accounting Subsystem (Pure Class-Based Architecture)

> **Directory**: `backend/modules/accounting/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Rex, Aria, Luna)  
> **Pattern**: Pure Object-Oriented Single-Responsibility Classes (OOP)

---

## 1. Directory Purpose & Scope
The Accounting Subsystem is the financial backbone of Vyavastha ERP. It enforces autonomous double-entry ledger bookkeeping, manages Chart of Accounts (COA), executes atomic balanced journal postings, maintains real-time running balances, provides intelligent bank statement reconciliation, and renders statutory financial reports. Every module is structured into dedicated, instantiated classes.

---

## 2. Universal Class & Object Inventory
* `coordinator.py`:
  - `class PostingCoordinator`: Central transaction gateway enforcing the double-entry invariant ($\sum \text{Debit} == \sum \text{Credit}$), period locks, and multi-tenant RLS isolation.
* `validator.py`:
  - `class JournalEntryValidator`: Enforces fiscal period openness, currency precision, non-zero line items, and account status validation.
* `incremental_balance.py`:
  - `class IncrementalBalanceEngine`: Auto-adjusts running balances on write and in micro-batches (every 10–50 journal items or daily), eliminating slow full-table scans at 1,000,000+ entries.
* `bank_reconciliation.py`:
  - `class BankStatementParser`: Extracts transactions from CSV, Excel, and MT940 feeds into typed `RawBankTransaction` objects.
  - `class FuzzyBankReconciliationEngine`: Real-world fuzzy token matching, UTR extraction, bank charge tolerance detection, and confidence scoring.
  - `class ReconciliationReviewService`: Presents matched pairs to accounting officers with confidence ratings for 1-click ledger posting.
* `services.py`:
  - `class FinancialReportGenerator`: Renders Trial Balance, P&L, Balance Sheet, and General Ledger via instant $O(1)$ running balance queries.
* `cache.py`:
  - `class AccountingCacheManager`: Thread-safe cache holding pre-calculated summary structures, automatically invalidated on journal commit.
* `router.py`:
  - `class AccountingController`: FastAPI endpoint definitions delegating cleanly to service classes.

---

## 3. User Decisions & Directives Addressed
1. **Micro-Batch Auto-Adjust Incremental Balances**:
   - User directive: `"why we use an auto adj ater very 10 -50 enety on dialy what ever"`.
   - Replaced full-table historical summing with an **Incremental Running Balance Engine**. Every write atomically updates `account_running_balance`. For high-throughput streams, micro-batches run every 10–50 entries or at daily cutoff, ensuring $O(1)$ read performance ($< 10\text{ms}$) even at 10,000,000+ records.
2. **Real-World Bank Reconciliation with Name Mismatch Handling**:
   - User directive: `"but ther are mnay problm in that ho to handl like the issue in name in bnak and more"`.
   - Solved via a **Multi-Tier Fuzzy Reconciliation Engine**: handles bank statement name variations, messy narration strings, UTR number parsing, and bank deduction fee tolerances with human confirmation.
3. **Pure Class Architecture**: All services, validators, and coordinators encapsulated into cohesive OOP classes.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 6.1: `IncrementalBalanceEngine` Class Implementation
```python
class IncrementalBalanceEngine:
    """Maintains pre-aggregated running balances updated atomically on journal commit."""
    
    @classmethod
    def apply_journal_entry(cls, session: Session, entry: JournalEntry) -> None:
        """Applies net debits and credits to account_running_balance immediately on post."""
        for item in entry.items:
            session.exec(
                text("""
                    INSERT INTO account_running_balance (super_user_id, account_id, current_debit, current_credit, entry_count, last_updated)
                    VALUES (:tenant, :account, :dr, :cr, 1, NOW())
                    ON CONFLICT (super_user_id, account_id)
                    DO UPDATE SET 
                        current_debit = account_running_balance.current_debit + EXCLUDED.current_debit,
                        current_credit = account_running_balance.current_credit + EXCLUDED.current_credit,
                        entry_count = account_running_balance.entry_count + 1,
                        last_updated = NOW();
                """),
                params={"tenant": entry.super_user_id, "account": item.account_id, "dr": item.debit, "cr": item.credit}
            )

    @classmethod
    def reconcile_micro_batch(cls, session: Session, tenant_id: int, threshold_entries: int = 50) -> None:
        """Runs periodic micro-batch reconciliation every 10-50 entries or daily cutoff."""
        ...
```

### Plan 6.2: `FuzzyBankReconciliationEngine` Class Implementation
```python
class FuzzyBankReconciliationEngine:
    """Addresses real-world bank feed issues: messy narrations, name variations, UTRs, and fee deductions."""
    
    UTR_REGEX = re.compile(r'\b[A-Z0-9]{16,22}\b', re.IGNORECASE)
    
    @classmethod
    def match_transaction(
        cls, 
        bank_tx: RawBankTransaction, 
        pending_invoices: List[SalesInvoice]
    ) -> ReconciliationMatchResult:
        # Step 1: Extract UTR / Reference from narration
        utr_match = cls.UTR_REGEX.search(bank_tx.narration)
        extracted_utr = utr_match.group(0) if utr_match else None
        
        candidates = []
        for inv in pending_invoices:
            score = 0.0
            reasons = []
            
            # Check 1: Exact UTR / Reference match (100% confidence)
            if extracted_utr and inv.reference_no and extracted_utr.lower() == inv.reference_no.lower():
                return ReconciliationMatchResult(invoice=inv, confidence=100.0, match_type="EXACT_UTR")
                
            # Check 2: Amount exact match or within bank charge fee tolerance (e.g. ₹10-₹50 IMPS fee)
            amount_diff = abs(bank_tx.amount - inv.amount_residual)
            if amount_diff == Decimal("0.00"):
                score += 50.0
                reasons.append("Exact amount match")
            elif amount_diff <= Decimal("50.00"):  # Common bank IMPS/NEFT transfer charge
                score += 40.0
                reasons.append(f"Amount within ₹{amount_diff} bank fee tolerance")
                
            # Check 3: Fuzzy Party Name Matching (Levenshtein + Token Set Ratio)
            normalized_bank_name = cls._clean_narration_name(bank_tx.narration)
            name_similarity = fuzz.token_set_ratio(normalized_bank_name, inv.client_name)
            if name_similarity >= 85:
                score += 45.0 * (name_similarity / 100.0)
                reasons.append(f"Party name match ({name_similarity}% fuzzy similarity)")
                
            if score >= 50.0:
                candidates.append((score, inv, reasons, amount_diff))
                
        # Sort by highest score
        candidates.sort(key=lambda x: x[0], reverse=True)
        if candidates:
            best_score, best_inv, best_reasons, fee = candidates[0]
            return ReconciliationMatchResult(
                invoice=best_inv, 
                confidence=best_score, 
                match_type="FUZZY_SUGGESTION" if best_score < 100.0 else "EXACT",
                suggested_bank_charge=fee if fee > 0 else Decimal("0.00"),
                reasons=best_reasons
            )
            
        return ReconciliationMatchResult(confidence=0.0, match_type="NO_MATCH")
```

### Plan 6.3: Human-in-the-Loop Reconciliation Review Dashboard
* Any match with confidence $< 100\%$ is staged in a review screen showing side-by-side party name, narration snippet, calculated fee, and confidence score.
* The finance user clicks **"Approve & Post"** or **"Split / Reassign"** with one click, preserving ledger integrity without blind automation errors.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement `IncrementalBalanceEngine` with atomic running balance table.
- [ ] Implement `FuzzyBankReconciliationEngine` with UTR extraction and token-set fuzzy matching.
- [ ] Build `HumanInTheLoopReconciliationDashboard` for review-before-commit workflows.
- [ ] Refactor all accounting components into pure single-responsibility classes.

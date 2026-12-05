# Accounting & Double-Entry Ledger Architecture

## 1. Executive Summary
The Accounting subsystem in Vyavastha ERP implements an autonomous, mathematically balanced double-entry general ledger. It guarantees compliance with standard financial reporting principles (GAAP / IFRS), immutability of posted transactions, and instant real-time financial reporting (Trial Balance, Profit & Loss, Balance Sheet, General Ledger).

---

## 2. Mathematical Foundation & Invariants

The general ledger operates on two inviolable mathematical invariants:

### Invariant 1: Double-Entry Equilibrium
For every posted journal entry:
$$\sum_{i=1}^{n} \text{Debit}_i - \sum_{j=1}^{m} \text{Credit}_j = 0$$

### Invariant 2: Fundamental Balance Sheet Equation
Across the entire chart of accounts:
$$\text{Total Assets} = \text{Total Liabilities} + \text{Total Equity} + (\text{Total Revenue} - \text{Total Expenses})$$

---

## 3. Chart of Accounts (COA) Hierarchy

```mermaid
graph TD
    Root[Chart of Accounts] --> A[1000: Assets<br/>Normal Balance: Debit]
    Root --> L[2000: Liabilities<br/>Normal Balance: Credit]
    Root --> E[3000: Equity<br/>Normal Balance: Credit]
    Root --> R[4000: Revenue<br/>Normal Balance: Credit]
    Root --> X[5000: Expenses<br/>Normal Balance: Debit]

    A --> A1[1100: Cash & Bank]
    A --> A2[1200: Accounts Receivable / Debtors]
    A --> A3[1300: Inventory Asset]
    A --> A4[1400: Input Tax Credits / GST]

    L --> L1[2100: Accounts Payable / Creditors]
    L --> L2[2200: Output Tax Liability / GST]
    L --> L3[2300: Short-Term Loans]

    E --> E1[3100: Retained Earnings]
    E --> E2[3200: Owner's Capital]

    R --> R1[4100: Domestic Product Sales]
    R --> R2[4200: Service & Maintenance Revenue]

    X --> X1[5100: Cost of Goods Sold - COGS]
    X --> X2[5200: Freight & Transport Inward]
    X --> X3[5300: Administrative & Office Expense]
```

---

## 4. The Posting Coordinator (`backend/modules/accounting/coordinator.py`)

All financial ledger postings pass through a single centralized gateway: the `PostingCoordinator`.

### Coordination Workflow
```
[Client / Sales / Purchase Action]
               │
               ▼
    [Prepare Journal Blueprint]
               │
               ▼
    ┌────────────────────────────────────────────────────────┐
    │              PostingCoordinator.post()                 │
    │  1. Check Fiscal Period (Locked / Closed Validation)   │
    │  2. Verify Tenant Boundaries (account.tenant_id == t)  │
    │  3. Verify Invariant: abs(sum(Dr) - sum(Cr)) < 0.001   │
    │  4. Assign Sequential Journal Entry Sequence Number    │
    │  5. Atomically Insert JournalEntry and JournalItems    │
    │  6. Invalidate Financial Report Cache                  │
    └────────────────────────────────────────────────────────┘
               │
               ▼
      [Commit Transaction]
```

### Abort Conditions
If any of the following occur, the coordinator raises an `AccountingException` and issues an **atomic database rollback**:
1. Imbalance between debit and credit sums ($\Delta \neq 0$).
2. Posting date belongs to a locked or closed fiscal period.
3. Target accounts belong to another tenant or are marked inactive.
4. Attempting to post zero or negative amounts.

---

## 5. Financial Reporting Engine

Implemented in `backend/modules/accounting/services.py`:

| Report | Purpose | Invariant Verification |
|---|---|---|
| **Trial Balance** | Summary of closing debit and credit balances for all accounts | $\sum \text{Debit Balances} == \sum \text{Credit Balances}$ |
| **Profit & Loss (P&L)** | Computes net income over an accounting interval | $\text{Net Profit} = \sum \text{Revenues} - \sum \text{Expenses}$ |
| **Balance Sheet** | Point-in-time financial statement of net worth | $\text{Assets} == \text{Liabilities} + \text{Equity} + \text{Net Income}$ |
| **General Ledger** | Chronological audit ledger for an individual account | $\text{Closing} = \text{Opening} + \Delta\text{Debits} - \Delta\text{Credits}$ |

---

## 6. Immutability & Audit Trails

1. **Zero Destructive Updates**: Once a `JournalEntry` is marked `posted`, the database layer rejects `UPDATE` or `DELETE` queries on its line items.
2. **Reversals via Credit/Debit Notes**: Mistakes are corrected through offsetting reversal entries, preserving a permanent legal audit trail.
3. **Audit Log Hooks**: Every journal creation records the creating `user_id`, machine IP, timestamp, and linked source document (e.g., `sales_invoice:INV-2026-001`).

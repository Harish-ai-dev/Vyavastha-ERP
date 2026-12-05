# Directory Scope & Strategic Plan: Parties & Stakeholders Subsystem

> **Directory**: `backend/modules/parties/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Rex, Luna)

---

## 1. Directory Purpose & Scope
The Parties Subsystem manages business stakeholder relationships: Customers (Debtors), Suppliers/Vendors (Creditors), Contractors, and internal Contact Persons.

---

## 2. Component & File Inventory
* `models.py`: Database models: `Party`, `PartyContact`, `PartyAddress`, `PartyBanking`.
* `services.py`: Customer credit limits, balance aging calculations, and GSTIN validation.
* `repository.py`: Data persistence layer for clients and suppliers.
* `router.py`: REST endpoints for CRM parties and directory search.
* `schemas.py`: Pydantic models for party creation, address books, and bank accounts.

---

## 3. Identified Problems & Technical Gaps
1. **GSTIN Format Verification**: While GSTINs are stored, the backend does not validate the statutory checksum algorithm (Modulo 36 algorithm prescribed by GSTN).
2. **Credit Limit Enforcement**: Customers with overdue invoices can continue placing new sales orders without automated credit-hold warnings.
3. **Multiple Shipping Addresses**: Clients often have multiple branch locations or shipping destinations; currently, only a primary billing address is standard.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 8.1: Statutory GSTIN Modulo 36 Checksum Validator
* Implement an offline Modulo 36 checksum validator in `services.py`:
  - Validates 15-character structure: State Code (2) + PAN (10) + Entity Code (1) + 'Z' (1) + Checksum Digit (1).
  - Prevents typos and clerical errors during customer onboarding.

### Plan 8.2: Automated Credit Limit & Overdue Lock
* Add `credit_limit` and `credit_days` to `Party`.
* During Sales Order and Invoice creation, calculate the client's current outstanding balance:
  - If $\text{Total Outstanding} + \text{New Order} > \text{Credit Limit}$, require an explicit SuperAdmin override.

### Plan 8.3: Multi-Location Address Book
* Enhance `PartyAddress` to support multiple tagged shipping addresses (`Warehouse A`, `Project Site B`), selectable during quotation and invoice creation.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement statutory GSTIN Modulo 36 validation logic.
- [ ] Implement customer credit limit verification in sales services.
- [ ] Add multi-location shipping address support.

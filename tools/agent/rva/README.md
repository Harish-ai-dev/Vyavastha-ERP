# BusyWin Reverse Engineering & Architecture Dossier (RVA)

Comprehensive reverse engineering analysis, database forensics, and statutory accounting engine specifications extracted from **BusyWin (Busy 21)** installed at `C:\BusyWin`.

---

## Dossier Navigation

| Document | Description |
| :--- | :--- |
| **[01_BUSYWIN_ARCHITECTURE_OVERVIEW.md](01_BUSYWIN_ARCHITECTURE_OVERVIEW.md)** | Binary decomposition, PE executables, COM DLLs, Microsoft Jet 4.0 (`.bds`) storage engine, master database password (`ILoveMyINDIA`), file locks (`locks.sys`), and multi-year data partitioning. |
| **[02_DATABASE_SCHEMA_AND_MODELS.md](02_DATABASE_SCHEMA_AND_MODELS.md)** | Single-Table-Inheritance Master System (`Master1`), `MasterType` enum (1 to 68), address profiles (`MasterAddressInfo`), and company metadata (`Company`). |
| **[03_TRANSACTION_ENGINE_AND_VOUCHERS.md](03_TRANSACTION_ENGINE_AND_VOUCHERS.md)** | Double-entry voucher architecture, `VchType` mappings (Sales, Purchase, Payment, Receipt, Journal), the `Tran1`–`Tran5` relational pipeline, and high-speed daily balance caches (`DailySum`). |
| **[04_GST_TAXATION_AND_COMPLIANCE.md](04_GST_TAXATION_AND_COMPLIANCE.md)** | Statutory Indian GST framework, intra-state (CGST+SGST) vs inter-state (IGST) determination rules, `VchGSTSumItemWise` schema, HSN/SAC mappings, E-Invoicing (`quricol32.dll` QR rendering), and GSTR-2B reconciliation. |
| **[05_ACCOUNTING_SOFTWARE_COMPARISON_AND_BEST_PRACTICES.md](05_ACCOUNTING_SOFTWARE_COMPARISON_AND_BEST_PRACTICES.md)** | Architectural comparison matrix (Busy vs Tally Prime vs Marg vs Zoho Books vs NOMO ERP), key ergonomic lessons, eliminating legacy flaws (SMB corruption, 2GB ceiling), and modernization blueprint. |
| **[`extract_busywin.py`](extract_busywin.py)** | Standalone automated Python migration and extraction utility that connects to Busy databases via OLE DB, unmasks the Jet password, and exports Company, Masters, and Invoices to JSON. |
| **[`extracted_data/`](extracted_data/)** | Live data extracted from `C:\BusyWin\DATA\COMP0001` (`company_profile.json`, `masters.json`, `recent_invoices.json`). |

---

## Quick Start: Extracting BusyWin Data

To extract data directly from an active BusyWin installation:

```bash
# From repository root
python "my-agent/rva/extract_busywin.py"
```

The script will automatically detect the database password, connect to `db.bds` and `db12026.bds`, and output sanitized JSON files to `my-agent/rva/extracted_data/`.

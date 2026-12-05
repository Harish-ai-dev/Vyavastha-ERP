# BusyWin Reverse Engineering & Architecture Analysis (RVA)
## Part 1: System Layout, Binary Decomposition & Database Engine

---

### 1. Executive Summary

**Busy Accounting Software (BusyWin)** is one of the dominant desktop Enterprise Resource Planning (ERP) and business accounting platforms in India, catering primarily to MSMEs, wholesale traders, distributors, and manufacturing businesses.

This reverse engineering audit investigates an active installation located at `C:\BusyWin`, revealing its complete internal engineering:
- **Core Technology Stack:** Microsoft Visual Basic 6.0 / C++ native PE executables and COM DLLs.
- **Underlying Storage Engine:** Microsoft Jet 4.0 Database Engine (Access 2000/2003 `.mdb` format disguised with the `.bds` extension).
- **Security & Obfuscation:** Global database password `ILoveMyINDIA` XOR-encoded in the Jet header; hardware-bound licensing via Sentry hardware keys (dongles) or software serial registration.
- **Multi-Year Data Partitioning:** Company masters isolated in `db.bds`; financial transactions partitioned yearly into `db1<YYYY>.bds`.

---

### 2. Filesystem & Directory Topology (`C:\BusyWin`)

```
C:\BusyWin\
├── Busy21.exe                    # Core UI & business logic runtime engine (VB6 / C++)
├── BusyWin21.exe                 # Bootstrapper launcher & elevation stub
├── dao360.dll                    # Microsoft Data Access Objects 3.60 (Jet 4.0 engine wrapper)
├── quricol32.dll                 # QR code generation engine (for GST B2B e-Invoices / B2C)
├── sentrydll5.dll                # SafeNet / Rainbow Technologies Sentry hardware key driver
├── SENTRY.SYS / sentrymsp.vxd     # Kernel-mode hardware dongle drivers
├── BusyAgent2L.DLL               # Background sync & communication agent
├── BusyVAT21.dll                 # Statutory taxation, VAT & GST calculation engine
├── BusyExt21.dll / BS121.dll     # Advanced reporting, printing & report generation
├── QueryLog.Txt                  # Execution query log (UTF-16LE error telemetry)
├── DATA\                         # Company database repositories
│   └── COMP0001\                 # Company Code 0001 (Jogi Communication)
│       ├── db.bds                # Master Database (Company config, users, state tax profiles)
│       ├── db12024.bds           # FY 2024-2025 Transaction Ledger
│       ├── db12025.bds           # FY 2025-2026 Transaction Ledger
│       ├── db12026.bds           # FY 2026-2027 Transaction Ledger (Active)
│       ├── locks.sys             # Shared concurrency and multi-user file lock table
│       └── Sales-*.pdf           # Exported transaction vouchers
└── SYSTEM\                       # System-wide static templates and definitions
    ├── FORMATS.BDS               # Print document formats & bill designs (Jet 4.0)
    ├── CAPTIONS.BDS              # Multilingual & regional field labels (Jet 4.0)
    ├── PRINTER.BDS               # Dot-matrix & thermal printer hardware configurations
    └── TOD.BDS                   # Tip of the Day tips database
```

---

### 3. Database Engine & Security De-obfuscation

#### 3.1 Jet 4.0 Disguise (`.bds` Extension)
Busy uses `.bds` (*Busy Database System*) files. Inspecting byte offset `0x04` to `0x13`:
```hex
00 01 00 00 53 74 61 6E 64 61 72 64 20 4A 65 74 20 44 42
            S  t  a  n  d  a  r  d     J  e  t     D  B
```
This confirms that `.bds` files are standard Microsoft Jet 4.0 database files, readable by the Microsoft Jet 4.0 OLE DB provider and Access Database Engine (ACE).

#### 3.2 The Master Database Password
Every Busy `.bds` database file is protected with a Jet 4.0 database password. 
Using the Jet 4.0 password recovery algorithm (extracting the 40-byte UTF-16LE password block at offset `0x42` and unmasking against the static `JET4_XOR` matrix and creation-key at `0x66`):

```
File: C:\BusyWin\DATA\COMP0001\db.bds      -> Password: 'ILoveMyINDIA'
File: C:\BusyWin\DATA\COMP0001\db12026.bds -> Password: 'ILoveMyINDIA'
File: C:\BusyWin\SYSTEM\FORMATS.BDS        -> Password: 'ILoveMyINDIA'
```

**Standard OLE DB Connection String:**
```text
Provider=Microsoft.Jet.OLEDB.4.0;Data Source=C:\BusyWin\DATA\COMP0001\db12026.bds;Jet OLEDB:Database Password=ILoveMyINDIA;
```

---

### 4. Partitioning & Concurrency Model

1. **Two-Tier Database Partitioning:**
   - **Tier 1 (Company Master - `db.bds`):** Stores company identity, fiscal year definitions, system users, access rights, custom scripts, and GST registration profiles. Shared across all fiscal years.
   - **Tier 2 (Fiscal Year Ledger - `db1<YYYY>.bds`):** A distinct Jet database is provisioned for every financial year (e.g. `db12026.bds` for 2026-2027). When creating a new financial year, Busy creates a new database, copies master accounts (`Master1`) and computes the closing balances of `db12025.bds` to insert as opening balances in `db12026.bds`.

2. **Concurrency & File Locking:**
   - Multi-user concurrency over Windows SMB shares uses `locks.sys` in conjunction with Jet's native `.ldb` locking mechanism.
   - When a user edits a voucher, an entry is written to `locks.sys` tagging `VchCode` and workstation name.
   - **Known Limitation:** Prone to SMB corruption when network drops occur, leading to "Database Corrupt (Error 3043 / 3420)" requiring Busy's built-in "Compact & Repair Database" utility.

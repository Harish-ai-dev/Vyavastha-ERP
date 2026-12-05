# BusyWin Reverse Engineering & Architecture Analysis (RVA)
## Part 2: Database Schemas, Master System & Single-Table Inheritance

---

### 1. The Single-Table Inheritance Architecture (`Master1`)

BusyWin avoids standard relational multi-table normalization (e.g. separate `accounts`, `items`, `units`, `tax_rates` tables). Instead, it implements a high-performance **Single-Table Inheritance (STI)** pattern in the table `Master1` across both master and year databases.

All accounting entities share the same table, differentiated by the integer discriminator column `MasterType`.

#### `MasterType` Enumeration Dictionary

| `MasterType` | Domain Entity | Description & Examples |
| :--- | :--- | :--- |
| **`1`** | **Account Group** | Chart of accounts tree nodes (`Capital Account`, `Current Assets`, `Sundry Debtors`, `Sundry Creditors`). Self-referencing via `ParentGrp`. |
| **`2`** | **Account / Ledger** | Customers, Vendors, Banks, Expense, Income, Cash accounts (`BCM SCHOOL`, `Cash`, `HDFC Bank`). |
| **`6`** | **Item (Product/Service)** | Finished goods, raw materials, trading items (`HI FOCUS 2 WAY DOME CAM`, `GEONIX 64GB MEMORY CARD`). |
| **`7`** | **Currency** | Currency symbols and codes (`₹`, `$`, `€`). |
| **`8`** | **Unit of Measurement** | Stock counting units (`Pcs.`, `Kg`, `Mtr`, `Box`, `Units`). |
| **`9`** | **Bill Sundry** | Additional invoice line computations (`Rounded Off (+)`, `Rounded Off (-)`, `Freight Charges`, `Trade Discount`). |
| **`10`** | **Material Centre Group**| Physical location hierarchy (`Stores`, `Godowns`, `Production Floors`). |
| **`11`** | **Material Centre** | Specific warehouse / stock location (`Main Store`, `Shop Floor`). |
| **`12`** | **Tax Forms** | Statutory tax declaration forms (`C-Form`, `F-Form`, `H-Form`). |
| **`13`** | **Sale Type** | Tax nature of sale (`Local-18%`, `Local-Exempt`, `Inter-State-18%`, `Export-Nil`). Determines CGST+SGST vs IGST. |
| **`14`** | **Purchase Type** | Tax nature of purchase (`Local-18%`, `Composite Dealer`, `RCM-18%`). |
| **`21`** | **Voucher Series** | Numbering sequences (`Main`, `02Main`, `POS-Series`). |
| **`22`** | **TDS Category** | Tax Deducted at Source sections (`Commission or Brokerage 194H`, `Contractors 194C`). |
| **`25`** | **Tax Category** | Tax rate master (`18%`, `12%`, `5%`, `28%`, `Zero Rated`, `Exempt`). |
| **`30`** | **Discount Pricing Mode**| Discount matrices (`Simple Discount % of Price`, `% of MRP`, `% of Amount`). |
| **`31`** | **Markup Pricing Mode**  | Markup calculation strategies. |
| **`55`** | **Country** | Geographic entities (`India`, `Japan`, `USA`). |
| **`56`** | **State / UT** | Indian States & Union Territories with 2-digit GST state codes (`Punjab: 03`, `Delhi: 07`, `Haryana: 06`). |

---

### 2. Anatomy of `Master1` Columns

```sql
CREATE TABLE Master1 (
    Code INTEGER PRIMARY KEY,           -- Unique Master Code (sequential autoincrement ID)
    MasterType INTEGER NOT NULL,        -- Entity discriminator (1=Group, 2=Account, 6=Item...)
    Name VARCHAR(100) NOT NULL,         -- Official Master Name (e.g. 'JASSAL CCTV CAMERA')
    Alias VARCHAR(50),                  -- Short code / SKU / search alias
    PrintName VARCHAR(100),             -- Name to print on invoices / ledger statements
    ParentGrp INTEGER DEFAULT 0,        -- Hierarchical parent FK (Code in Master1)
    Stamp INTEGER DEFAULT 0,            -- Concurrency version / edit counter
    
    -- Generic Dimension & Value Vectors (Used dynamically depending on MasterType):
    D1 DOUBLE,                          -- For Items: Default Sale Price; For Accounts: Credit Limit
    D2 DOUBLE,                          -- For Items: Purchase Price; For Accounts: OpBal Amount
    D3 DOUBLE,                          -- For Items: MRP; For Accounts: Interest Rate
    D4 DOUBLE,                          -- Min Selling Price
    D5 DOUBLE,                          -- Re-order level quantity
    
    -- Foreign Key Links (CM1 to CM11):
    CM1 INTEGER,                        -- For Items: Tax Category Code (MasterType 25)
    CM2 INTEGER,                        -- For Items: Main Unit Code (MasterType 8)
    CM3 INTEGER,                        -- For Items: Alt Unit Code (MasterType 8)
    CM4 INTEGER,                        -- For Items: Default Sale Type (MasterType 13)
    CM5 INTEGER,                        -- For Accounts: Bill-by-Bill enabled (1=True, 0=False)
    
    -- GST & Statutory Attributes:
    HSNCode VARCHAR(20),                -- Harmonized System of Nomenclature code (e.g. '852580', '9987')
    SENO INTEGER,                       -- State / Excise identification
    DeactiveMaster BOOLEAN,             -- Soft delete / deactivated flag
    CreationTime DATETIME,              -- Audit trail creation timestamp
    CreatedBy VARCHAR(50),              -- Username who created record
    ModifiedBy VARCHAR(50),             -- Last updated by
    ModificationTime DATETIME           -- Last update timestamp
);
```

---

### 3. Master Address & Profile Records (`MasterAddressInfo`)

When an Account (`MasterType=2`) is created for a customer or vendor, detailed statutory and address information is stored in `MasterAddressInfo` linked by `MasterCode`:

```sql
CREATE TABLE MasterAddressInfo (
    MasterCode INTEGER PRIMARY KEY,     -- FK to Master1.Code
    Address1 VARCHAR(100),              -- Street address line 1
    Address2 VARCHAR(100),              -- Street address line 2
    Address3 VARCHAR(100),              -- City / District
    Address4 VARCHAR(100),              -- State / Postal code
    TelNo VARCHAR(50),                  -- Phone numbers
    MobileNo VARCHAR(50),               -- WhatsApp / SMS alerts mobile
    Email VARCHAR(100),                 -- Billing / statement email address
    GSTNo VARCHAR(15),                  -- 15-character GSTIN (e.g. '03BWEPK7105B1Z7')
    TypeOfDealer INTEGER,               -- 0=Unregistered, 1=Registered Regular, 2=Composition, 3=Overseas
    ITPAN VARCHAR(10),                  -- Permanent Account Number (10 characters)
    AdharNo VARCHAR(20),                -- UID / Aadhaar number
    FSSAINo VARCHAR(30),                -- Food safety license number
    UdyamNo VARCHAR(30),                -- MSME Udyam registration number
    MSMEType INTEGER                    -- Micro, Small, Medium enterprise flag
);
```

---

### 4. Company Profile Model (`Company` in `db.bds`)

The `Company` table in the master database defines the root organization profile:

```json
{
  "Name": "JOGI COMMUNICATION",
  "PrintName": "JOGI COMMUNICATION",
  "Address1": "75XG RISHI NAGAR NEAR DURGA",
  "Address2": "MATA MANDIR , PUNJAB , LUDHIANA",
  "Pincode": "141001",
  "TelNo": "9217271307",
  "Email": "jogicommunications@gmail.com",
  "GSTNo": "03BWEPK7105B1Z7",
  "SerialNo": "16162105",
  "BegFY": "2024-04-01",
  "Major": 21,
  "Minor": 0,
  "Revision": "14.2",
  "BDEPName": "JOGI COMMUNICATION",
  "BDEPWhatsApp": "919217271307",
  "BDEPMobile": "9217271307"
}
```
*(Extracted directly from the active live database `C:\BusyWin\DATA\COMP0001\db.bds`)*

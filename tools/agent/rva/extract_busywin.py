"""
BusyWin Data Extraction & Migration Tool (RVA)
Part of NOMO / Vyavastha ERP Agent Suite.

Extracts Company Profile, Accounts, Items, Units, and Invoices from
BusyWin Jet 4.0 databases (.bds) directly into clean JSON format.
"""

import os
import sys
import json
import struct
import tempfile
import subprocess
from pathlib import Path

# Default global BusyWin Jet 4.0 XOR key schedule
JET4_XOR = [
    0x6aba, 0x37ec, 0xd561, 0xfa9c, 0xcffa,
    0xe628, 0x272f, 0x608a, 0x0568, 0x367b,
    0xe3c9, 0xb1df, 0x654b, 0x4313, 0x3ef3,
    0x33b1, 0xf008, 0x5b79, 0x24ae, 0x2a7c
]

def recover_jet_password(file_path: str) -> str:
    """Recovers the Jet 4.0 database password from file header."""
    try:
        with open(file_path, "rb") as f:
            header = f.read(4096)
        if len(header) < 0x80 or header[0] != 0:
            return "ILoveMyINDIA"
        
        pwd_raw = header[0x42:0x42+40]
        pwd4 = list(struct.unpack("<20H", pwd_raw))
        magic = struct.unpack("<H", header[0x66:0x68])[0] ^ JET4_XOR[18]
        
        chars = []
        for i in range(18):
            val = pwd4[i] ^ JET4_XOR[i]
            if val > 255:
                val ^= magic
            val &= 0xFF
            if val == 0:
                break
            chars.append(chr(val))
        res = "".join(chars)
        return res if res else "ILoveMyINDIA"
    except Exception:
        return "ILoveMyINDIA"


def run_ps_script(script_content: str, timeout_sec: int = 60) -> str:
    """Writes script to a temp file and executes via 32-bit PowerShell."""
    ps32 = r"C:\Windows\SysWOW64\WindowsPowerShell\v1.0\powershell.exe"
    if not os.path.exists(ps32):
        ps32 = "powershell.exe"
    
    with tempfile.NamedTemporaryFile("w", suffix=".ps1", delete=False, encoding="utf-8") as f:
        f.write(script_content)
        tmp_path = f.name
    
    try:
        cmd = [ps32, "-ExecutionPolicy", "Bypass", "-File", tmp_path]
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=timeout_sec)
        if res.returncode != 0:
            raise RuntimeError(f"PowerShell error: {res.stderr}")
        return res.stdout.strip()
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def extract_company(busy_dir: str, comp_code: str = "COMP0001") -> dict:
    """Extracts root company profile from db.bds."""
    db_path = os.path.join(busy_dir, "DATA", comp_code, "db.bds")
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Database not found: {db_path}")
    
    pwd = recover_jet_password(db_path)
    ps = f"""
    $conn = New-Object -ComObject ADODB.Connection
    $connStr = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source={db_path};Jet OLEDB:Database Password={pwd};"
    $conn.Open($connStr)
    $rs = $conn.Execute("SELECT * FROM [Company]")
    $dict = @{{}}
    for ($i = 0; $i -lt $rs.Fields.Count; $i++) {{
        $f = $rs.Fields.Item($i)
        if ($f.Value -ne $null) {{
            $dict[$f.Name] = $f.Value.ToString()
        }}
    }}
    $conn.Close()
    $dict | ConvertTo-Json
    """
    out = run_ps_script(ps)
    return json.loads(out) if out else {}


def extract_masters(busy_dir: str, comp_code: str = "COMP0001", year: str = "2026") -> dict:
    """Extracts Accounts, Items, Groups, and Units from Master1."""
    db_path = os.path.join(busy_dir, "DATA", comp_code, f"db1{year}.bds")
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Year database not found: {db_path}")
    
    pwd = recover_jet_password(db_path)
    ps = f"""
    $conn = New-Object -ComObject ADODB.Connection
    $connStr = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source={db_path};Jet OLEDB:Database Password={pwd};"
    $conn.Open($connStr)
    
    # 1. Accounts (MasterType = 2)
    $rsAcc = $conn.Execute("SELECT Code, Name, PrintName, ParentGrp FROM [Master1] WHERE MasterType = 2")
    $accounts = @()
    while (-not $rsAcc.EOF) {{
        $acc = @{{
            Code = [int]$rsAcc.Fields.Item("Code").Value;
            Name = [string]$rsAcc.Fields.Item("Name").Value;
            PrintName = [string]$rsAcc.Fields.Item("PrintName").Value;
            ParentGrp = [int]$rsAcc.Fields.Item("ParentGrp").Value;
        }}
        $accounts += $acc
        $rsAcc.MoveNext()
    }}
    $rsAcc.Close()

    # 2. Items (MasterType = 6)
    $rsItems = $conn.Execute("SELECT Code, Name, PrintName, HSNCode, D1 as SalePrice, D2 as PurcPrice, D3 as MRP FROM [Master1] WHERE MasterType = 6")
    $items = @()
    while (-not $rsItems.EOF) {{
        $itm = @{{
            Code = [int]$rsItems.Fields.Item("Code").Value;
            Name = [string]$rsItems.Fields.Item("Name").Value;
            PrintName = [string]$rsItems.Fields.Item("PrintName").Value;
            HSNCode = [string]$rsItems.Fields.Item("HSNCode").Value;
            SalePrice = [double]$rsItems.Fields.Item("SalePrice").Value;
            PurcPrice = [double]$rsItems.Fields.Item("PurcPrice").Value;
            MRP = [double]$rsItems.Fields.Item("MRP").Value;
        }}
        $items += $itm
        $rsItems.MoveNext()
    }}
    $rsItems.Close()

    # 3. Units (MasterType = 8)
    $rsUnits = $conn.Execute("SELECT Code, Name, PrintName FROM [Master1] WHERE MasterType = 8")
    $units = @()
    while (-not $rsUnits.EOF) {{
        $u = @{{
            Code = [int]$rsUnits.Fields.Item("Code").Value;
            Name = [string]$rsUnits.Fields.Item("Name").Value;
        }}
        $units += $u
        $rsUnits.MoveNext()
    }}
    $rsUnits.Close()

    $conn.Close()
    
    @{{ accounts = $accounts; items = $items; units = $units }} | ConvertTo-Json -Depth 3
    """
    out = run_ps_script(ps, timeout_sec=45)
    return json.loads(out) if out else {"accounts": [], "items": [], "units": []}


def extract_invoices(busy_dir: str, comp_code: str = "COMP0001", year: str = "2026", limit: int = 50) -> list:
    """Extracts recent Sales Invoices with line items and customer details."""
    db_path = os.path.join(busy_dir, "DATA", comp_code, f"db1{year}.bds")
    if not os.path.exists(db_path):
        raise FileNotFoundError(f"Year database not found: {db_path}")
    
    pwd = recover_jet_password(db_path)
    ps = f"""
    $conn = New-Object -ComObject ADODB.Connection
    $connStr = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source={db_path};Jet OLEDB:Database Password={pwd};"
    $conn.Open($connStr)

    $rsVch = $conn.Execute("SELECT TOP {limit} VchCode, VchNo, Date, MasterCode1 as PartyCode, VchSalePurcAmt as TaxableAmt, VchAmtBaseCur as TotalAmt FROM [Tran1] WHERE VchType = 9 ORDER BY VchCode DESC")
    $invoices = @()
    while (-not $rsVch.EOF) {{
        $inv = @{{
            VchCode = [int]$rsVch.Fields.Item("VchCode").Value;
            VchNo = ([string]$rsVch.Fields.Item("VchNo").Value).Trim();
            Date = [string]$rsVch.Fields.Item("Date").Value;
            PartyCode = [int]$rsVch.Fields.Item("PartyCode").Value;
            TaxableAmt = [double]$rsVch.Fields.Item("TaxableAmt").Value;
            TotalAmt = [double]$rsVch.Fields.Item("TotalAmt").Value;
        }}
        $invoices += $inv
        $rsVch.MoveNext()
    }}
    $rsVch.Close()
    $conn.Close()

    $invoices | ConvertTo-Json -Depth 2
    """
    out = run_ps_script(ps, timeout_sec=45)
    return json.loads(out) if out else []


if __name__ == "__main__":
    busy_root = r"C:\BusyWin"
    out_dir = Path(__file__).resolve().parent / "extracted_data"
    out_dir.mkdir(exist_ok=True)

    print("==================================================")
    print(" BUSYWIN DATA EXTRACTION SUITE (NOMO RVA)")
    print(f" Source: {busy_root}")
    print("==================================================")

    print("\n[1/4] Extracting Company Profile from db.bds...")
    comp = extract_company(busy_root)
    print(f"      Company: {comp.get('Name')} | GSTIN: {comp.get('GSTNo')}")
    with open(out_dir / "company_profile.json", "w", encoding="utf-8") as f:
        json.dump(comp, f, indent=2)

    print("\n[2/4] Extracting Master Entities from db12026.bds...")
    masters = extract_masters(busy_root, "COMP0001", "2026")
    acc_count = len(masters.get("accounts", []))
    item_count = len(masters.get("items", []))
    unit_count = len(masters.get("units", []))
    print(f"      Extracted {acc_count} Accounts, {item_count} Items, {unit_count} Units.")
    with open(out_dir / "masters.json", "w", encoding="utf-8") as f:
        json.dump(masters, f, indent=2)

    print("\n[3/4] Extracting Recent Sales Invoices (VchType=9)...")
    invoices = extract_invoices(busy_root, "COMP0001", "2026", limit=25)
    print(f"      Extracted {len(invoices)} recent sales vouchers.")
    with open(out_dir / "recent_invoices.json", "w", encoding="utf-8") as f:
        json.dump(invoices, f, indent=2)

    print(f"\n[4/4] SUCCESS: Complete data extraction finished!")
    print(f"      Artifacts saved to: {out_dir}")

"""
Chart of Accounts standard template for Indian Accounting and GST Ledgers.
Used during POST /api/v1/setup to seed tenant accounts and map system roles.
"""

from typing import Dict, List, TypedDict


class AccountTemplateEntry(TypedDict):
    code: str
    name: str
    account_type: str
    role: str


STANDARD_COA_TEMPLATE: List[AccountTemplateEntry] = [
    # Assets (1000 - 1999)
    {"code": "1100", "name": "Trade Receivables", "account_type": "Asset", "role": "receivable"},
    {"code": "1200", "name": "Bank Account", "account_type": "Asset", "role": "bank"},
    {"code": "1210", "name": "Cash on Hand", "account_type": "Asset", "role": "cash"},
    {"code": "1300", "name": "Inventory / Stock", "account_type": "Asset", "role": "inventory"},
    {"code": "1410", "name": "Input CGST", "account_type": "Asset", "role": "input_cgst"},
    {"code": "1420", "name": "Input SGST", "account_type": "Asset", "role": "input_sgst"},
    {"code": "1430", "name": "Input IGST", "account_type": "Asset", "role": "input_igst"},

    # Liabilities (2000 - 2999)
    {"code": "2100", "name": "Trade Payables", "account_type": "Liability", "role": "payable"},
    {"code": "2210", "name": "Output CGST", "account_type": "Liability", "role": "output_cgst"},
    {"code": "2220", "name": "Output SGST", "account_type": "Liability", "role": "output_sgst"},
    {"code": "2230", "name": "Output IGST", "account_type": "Liability", "role": "output_igst"},

    # Equity (3000 - 3999)
    {"code": "3100", "name": "Owner Capital", "account_type": "Equity", "role": "equity"},
    {"code": "3200", "name": "Retained Earnings", "account_type": "Equity", "role": "retained_earnings"},

    # Income (4000 - 4999)
    {"code": "4100", "name": "Sales Account", "account_type": "Income", "role": "sales"},

    # Expenses (5000 - 5999)
    {"code": "5100", "name": "Cost of Goods Sold", "account_type": "Expense", "role": "cogs"},
    {"code": "5200", "name": "Purchase Account", "account_type": "Expense", "role": "purchase"},
]

__all__ = ["STANDARD_COA_TEMPLATE", "AccountTemplateEntry"]

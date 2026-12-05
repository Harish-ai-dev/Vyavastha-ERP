file_path = "frontend/src/app/(admin)/accounting/page.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    c = f.read().replace("\r\n", "\n")

target = """  { 
    title: "Financial Statements", 
    description: "Official Balance Sheet, Profit & Loss, and Trial Balance reports.", 
    href: "/financial-reports", 
    icon: BarChart3,
    metricLabel: "Statutory Reporting",
    badgeTone: "default"
  },"""

replacement = """  { 
    title: "Financial Statements", 
    description: "Official Balance Sheet, Profit & Loss, and Trial Balance reports.", 
    href: "/financial-reports", 
    icon: BarChart3,
    metricLabel: "Statutory Reporting",
    badgeTone: "default"
  },
  { 
    title: "Bank Feed Reconciliation", 
    description: "Fuzzy UTR stem matching, fee tolerance checks, and automated ledger clearance.", 
    href: "/accounting/reconciliation", 
    icon: Banknote,
    metricLabel: "Fuzzy Reconciler",
    badgeTone: "success"
  },"""

if target in c:
    c = c.replace(target, replacement, 1)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(c)
    print("Updated accounting/page.tsx with Bank Feed Reconciliation link successfully!")
else:
    print("Warning: Target not found in accounting/page.tsx")

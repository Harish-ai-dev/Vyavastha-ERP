import sys

file_path = "frontend/src/app/(admin)/items/page.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# Normalize CRLF
content = content.replace("\r\n", "\n")

target_import = """  CheckCircle2
} from "lucide-react";
import toast from "react-hot-toast";

import { api } from "@/api/client";"""

replacement_import = """  CheckCircle2,
  ScanLine
} from "lucide-react";
import toast from "react-hot-toast";

import { api } from "@/api/client";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";"""

if target_import in content:
    content = content.replace(target_import, replacement_import, 1)
    print("Replaced import successfully")
else:
    print("Warning: target_import not found")

target_state = """  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);"""
replacement_state = """  const [isAdjusting, setIsAdjusting] = useState<boolean>(false);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  // Optical Keyboard-Wedge Barcode Scanner Gun Listener
  useBarcodeScanner({
    autoResolveBackend: true,
    onScan: (scannedCode, itemData) => {
      if (itemData) {
        setHighlightedItemId(itemData.id || itemData.item_id);
        toast.success(`Scanned: ${itemData.item_id || itemData.sku} - ${itemData.name || itemData.item_name}`);
      } else {
        const match = products.find(
          (p: any) =>
            p.barcode === scannedCode ||
            p.sku === scannedCode ||
            p.item_id === scannedCode ||
            p.search_code === scannedCode
        );
        if (match) {
          setHighlightedItemId(match.id || match.item_id);
          toast.success(`Found Item: ${match.item_id || match.sku} - ${match.name || match.item_name}`);
        } else {
          toast.error(`Barcode not registered: ${scannedCode}`);
        }
      }
    },
  });"""

if target_state in content:
    content = content.replace(target_state, replacement_state, 1)
    print("Replaced state and added hook successfully")
else:
    print("Warning: target_state not found")

target_col = """    {
      accessorKey: "sku",
      header: "SKU / Code",
      cell: ({ row }) => {
        const val = row.original.sku || row.original.search_code || "—";
        return (
          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-muted border border-border text-foreground">
            {val}
          </span>
        );
      },
    },"""

replacement_col = """    {
      accessorKey: "item_id",
      header: "Item ID / SKU",
      cell: ({ row }) => {
        const item = row.original;
        const itemId = item.item_id || item.sku || item.search_code || "—";
        const isHighlighted = highlightedItemId && (item.id === highlightedItemId || item.item_id === highlightedItemId);
        return (
          <div className="flex flex-col gap-1 items-start">
            <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md border transition-all ${
              isHighlighted 
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 ring-2 ring-emerald-500/50' 
                : 'bg-primary/10 border-primary/20 text-primary'
            }`}>
              {itemId}
            </span>
            {item.barcode && (
              <span className="font-mono text-[10px] text-muted-foreground flex items-center gap-1">
                <ScanLine className="h-2.5 w-2.5" /> {item.barcode}
              </span>
            )}
          </div>
        );
      },
    },"""

if target_col in content:
    content = content.replace(target_col, replacement_col, 1)
    print("Replaced column definition successfully")
else:
    print("Warning: target_col not found")

with open(file_path, "w", encoding="utf-8") as f:
    f.write(content)
print("Saved items/page.tsx")

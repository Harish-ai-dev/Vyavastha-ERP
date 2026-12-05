import sys

file_path = "frontend/src/components/AccountForm.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# Normalize CRLF
content = content.replace("\r\n", "\n")

# 1. Add import
target_import = 'import { api } from "@/api/client";'
replacement_import = 'import { api } from "@/api/client";\nimport { GstinValidator, GstinValidationResult } from "@/lib/gstin-validator";'

if target_import in content:
    content = content.replace(target_import, replacement_import, 1)
    print("Added GstinValidator import")
else:
    print("Warning: target_import not found")

# 2. Add state & validation in handleGstinChange
target_handler = """  const handleGstinChange = (raw: string) => {
    const clean = raw.trim().toUpperCase();
    setForm((prev) => {"""

replacement_handler = """  const [gstinCheckResult, setGstinCheckResult] = useState<GstinValidationResult | null>(null);

  const handleGstinChange = (raw: string) => {
    const clean = raw.trim().toUpperCase();
    if (clean.length === 15) {
      const res = GstinValidator.verify(clean);
      setGstinCheckResult(res);
    } else {
      setGstinCheckResult(null);
    }
    setForm((prev) => {"""

if target_handler in content:
    content = content.replace(target_handler, replacement_handler, 1)
    print("Updated handleGstinChange with Modulo 36 validator")
else:
    print("Warning: target_handler not found")

# 3. Add visual feedback below input
target_input = """                  {gstEntityInfo && (
                    <span className="text-[10px] text-emerald-400 mt-1 block font-medium">
                      ✓ {gstEntityInfo}
                    </span>
                  )}"""

replacement_input = """                  {gstEntityInfo && (
                    <span className="text-[10px] text-emerald-400 mt-1 block font-medium">
                      ✓ {gstEntityInfo}
                    </span>
                  )}
                  {gstinCheckResult && (
                    <span className={`text-[10px] mt-1 block font-mono font-semibold ${
                      gstinCheckResult.isValid ? "text-emerald-400" : "text-rose-400"
                    }`}>
                      {gstinCheckResult.isValid 
                        ? `✓ Statutory Modulo 36 Verified (Check Digit: ${gstinCheckResult.actualCheckDigit})`
                        : `✕ Invalid GSTIN Checksum: Expected '${gstinCheckResult.expectedCheckDigit}', got '${gstinCheckResult.actualCheckDigit}'`
                      }
                    </span>
                  )}"""

if target_input in content:
    content = content.replace(target_input, replacement_input, 1)
    print("Added visual Modulo 36 feedback in JSX")
else:
    print("Warning: target_input not found")

with open(file_path, "w", encoding="utf-8") as f:
    f.write(content)

print("Saved AccountForm.tsx")

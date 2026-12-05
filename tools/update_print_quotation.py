file_path = "frontend/src/app/(admin)/quotations/[id]/print/page.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    c = f.read().replace("\r\n", "\n")

target = """      const url = await api.downloadQuotationPDF(id, format);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Quotation_${id}_${format}.pdf`;
      document.body.appendChild(a);"""

replacement = """      const url = await api.downloadQuotationPDF(id, format);
      const a = document.createElement('a');
      a.href = url;
      const rawName = quotation?.client_name || quotation?.customer_name || 'Client';
      const safeName = rawName.replace(/&/g, 'and').replace(/[^a-zA-Z0-9_\\- ]/g, '').trim().replace(/\\s+/g, '_');
      const numOnly = String(id || '0000').replace(/[^0-9]/g, '');
      const last4 = numOnly.length >= 4 ? numOnly.slice(-4) : numOnly.padStart(4, '0');
      a.download = `${safeName} ${last4}.pdf`;
      document.body.appendChild(a);"""

if target in c:
    c = c.replace(target, replacement, 1)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(c)
    print("Updated quotations print download naming convention successfully!")
else:
    print("Warning: target not found in quotations/[id]/print/page.tsx")

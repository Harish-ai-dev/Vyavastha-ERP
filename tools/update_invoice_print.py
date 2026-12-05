file_path = "frontend/src/app/(admin)/invoices/[id]/print/page.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    c = f.read().replace("\r\n", "\n")

target_btn = """             <button 
                onClick={() => handlePrint()}
                disabled={printing}
                className="h-12 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold shadow-xl shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
             >
                {printing ? (
                    <><span className="animate-spin">🔄</span> Generating...</>
                ) : (
                    <><Download size={18} /> Open PDF</>
                )}
             </button>
          </div>"""

replacement_btn = """             <button 
                onClick={() => handlePrint()}
                disabled={printing}
                className="h-12 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold shadow-xl shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
             >
                {printing ? (
                    <><span className="animate-spin">🔄</span> Generating...</>
                ) : (
                    <><Download size={18} /> Open PDF</>
                )}
             </button>
             <button 
                onClick={() => handleDownloadPDF()}
                disabled={printing}
                className="col-span-2 h-12 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                title="Downloads PDF strictly adhering to the standardized '{client_name} {last4_digits}.pdf' convention"
             >
                <Download size={18} /> Download Sharded PDF ({String(id || '0000').slice(-4)})
             </button>
          </div>"""

if target_btn in c:
    c = c.replace(target_btn, replacement_btn, 1)
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(c)
    print("Added Download Sharded PDF button successfully!")
else:
    print("Warning: target_btn not found")

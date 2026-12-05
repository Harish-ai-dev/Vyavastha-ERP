const fs = require('fs');

function processFile(file) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Fix Labels: change 'text-slate-300' and 'text-[11px]' to 'text-sm font-medium text-muted-foreground'
    content = content.replace(/className="form-label[^"]+"/g, 'className="text-sm font-medium text-muted-foreground mb-1 block"');
    
    // Fix Section Headers: change inconsistent colors (text-purple-400, text-indigo-400, text-sky-400, text-orange-400) 
    // to standard text-foreground with border-b
    content = content.replace(/className="text-sm font-bold text-(purple|indigo|sky|orange|blue|emerald|violet)-[34]00[^"]*"/g, 'className="text-base font-semibold text-foreground border-b border-border pb-2 mb-4"');
    
    // Fix Inputs: standard h-9 instead of h-[40px]
    content = content.replace(/className="form-input[^"]*h-\[40px\][^"]*"/g, 'className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"');

    // Make regular form-inputs use standard styles too
    content = content.replace(/className="form-input"/g, 'className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"');
    
    // Fix the master layout classes
    content = content.replace(/bg-\[#0F172A\]|bg-slate-900|bg-\[#1e1e1e\]/g, 'bg-background');
    content = content.replace(/text-white|text-slate-100|text-slate-200/g, 'text-foreground');

    fs.writeFileSync(file, content);
}

processFile('frontend/src/components/AccountForm.tsx');
processFile('frontend/src/components/ItemForm.tsx');

const fs = require('fs');

function styleStrip(filePath) {
  let src = fs.readFileSync(filePath, 'utf8');
  const original = src.length;

  // 1. Remove neon box-shadow in inline styles
  src = src.replace(/boxShadow:\s*'[^']*(?:rgba|#[0-9a-f]+)[^']*'/gi, "boxShadow: 'none'");
  
  // 2. Remove backdropFilter
  src = src.replace(/backdropFilter:\s*'[^']*'/gi, "");
  
  // 3. Strip glassmorphism backgrounds (rgba dark)
  src = src.replace(/background:\s*'rgba\(\s*(?:15|19|30|13)\s*,\s*(?:23|26|41|18)\s*,\s*(?:42|42|59|27)[^']*\)'/gi, "background: 'transparent'");

  // 4. Replace linear-gradient with flat color
  src = src.replace(/background:\s*'linear-gradient\([^']+\)'/g, "background: 'var(--primary)'");

  // 5. Replace hardcoded color text with semantic
  src = src.replace(/color:\s*'#9CA3AF'/g, "color: 'var(--muted-foreground)'");
  src = src.replace(/color:\s*'#fff'(?!\w)/g, "color: 'var(--foreground)'");
  src = src.replace(/color:\s*'#ffffff'(?!\w)/gi, "color: 'var(--foreground)'");
  
  fs.writeFileSync(filePath, src);
  const saved = original - src.length;
  console.log(`${filePath}: stripped ~${saved} chars`);
}

// Settings page — complex, do targeted strip only
styleStrip('frontend/src/app/(admin)/settings/page.tsx');

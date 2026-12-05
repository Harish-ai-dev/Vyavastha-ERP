import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('------------------------------------------------------------');
console.log(' UNIVERSAL SMART SEARCH: <SmartPicker> VERIFICATION SUITE');
console.log('------------------------------------------------------------');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(message);
  } else {
    console.log(`✅ PASS: ${message}`);
    passedTests++;
  }
}

// 1. Test Architecture & Files
console.log('\n[Phase 1] Architecture & Single Source of Truth');
const smartPickerDir = path.join(rootDir, 'src', 'components', 'SmartPicker');
assert(fs.existsSync(smartPickerDir), 'SmartPicker directory exists in src/components/SmartPicker');
assert(fs.existsSync(path.join(smartPickerDir, 'types.ts')), 'types.ts exists');
assert(fs.existsSync(path.join(smartPickerDir, 'fuzzy.tsx')), 'fuzzy.tsx exists');
assert(fs.existsSync(path.join(smartPickerDir, 'useSmartPicker.ts')), 'useSmartPicker.ts exists');
assert(fs.existsSync(path.join(smartPickerDir, 'SmartPickerRow.tsx')), 'SmartPickerRow.tsx exists');
assert(fs.existsSync(path.join(smartPickerDir, 'SmartPickerSkeleton.tsx')), 'SmartPickerSkeleton.tsx exists');
assert(fs.existsSync(path.join(smartPickerDir, 'SmartPickerHeader.tsx')), 'SmartPickerHeader.tsx exists');
assert(fs.existsSync(path.join(smartPickerDir, 'SmartPickerFooter.tsx')), 'SmartPickerFooter.tsx exists');
assert(fs.existsSync(path.join(smartPickerDir, 'SmartPicker.tsx')), 'SmartPicker.tsx exists');
assert(fs.existsSync(path.join(smartPickerDir, 'index.ts')), 'index.ts exists');

// 2. Test Audit Document
console.log('\n[Phase 2] Search Audit Matrix');
const auditDoc = path.join(rootDir, '..', 'docs', 'search-audit.md');
assert(fs.existsSync(auditDoc), 'docs/search-audit.md exists');
const auditContent = fs.readFileSync(auditDoc, 'utf8');
assert(auditContent.includes('<SmartPicker>'), 'Audit document specifies <SmartPicker>');
assert(auditContent.includes('Global Command Palette'), 'Audit document includes Global Command Palette');
assert(auditContent.includes('Quotation Standards Directory'), 'Audit document includes Quotation Standards');

// 3. Test Consistency Enforcement (No rogue one-off search modals)
console.log('\n[Phase 3] Consistency Enforcement (No rogue search modals)');
const legacyDataTemplatePicker = path.join(rootDir, 'src', 'components', 'quotations', 'DataTemplatePicker.tsx');
assert(!fs.existsSync(legacyDataTemplatePicker), 'Deprecated DataTemplatePicker.tsx has been deleted');
const legacySmartTextPicker = path.join(rootDir, 'src', 'components', 'quotations', 'SmartTextPicker.tsx');
assert(!fs.existsSync(legacySmartTextPicker), 'Deprecated SmartTextPicker.tsx has been deleted');

// Check that LocalTableSearchModal wraps SmartPicker
const localTableSearchModal = fs.readFileSync(path.join(rootDir, 'src', 'components', 'LocalTableSearchModal.tsx'), 'utf8');
assert(localTableSearchModal.includes('SmartPicker'), 'LocalTableSearchModal delegates to SmartPicker');

// Check that SearchModal wraps SmartPicker
const searchModal = fs.readFileSync(path.join(rootDir, 'src', 'components', 'SearchModal.tsx'), 'utf8');
assert(searchModal.includes('SmartPicker'), 'SearchModal delegates to SmartPicker');

// Check that UniversalSearchModal wraps SmartPicker
const universalSearchModal = fs.readFileSync(path.join(rootDir, 'src', 'components', 'UniversalSearchModal.tsx'), 'utf8');
assert(universalSearchModal.includes('SmartPicker'), 'UniversalSearchModal delegates to SmartPicker');

// Check that GlobalCommandPalette wraps SmartPicker
const globalCommandPalette = fs.readFileSync(path.join(rootDir, 'src', 'components', 'GlobalCommandPalette.tsx'), 'utf8');
assert(globalCommandPalette.includes('SmartPicker'), 'GlobalCommandPalette delegates to SmartPicker');

// Check that quotations/new wraps SmartPicker
const quotationsNew = fs.readFileSync(path.join(rootDir, 'src', 'app', '(admin)', 'quotations', 'new', 'page.tsx'), 'utf8');
assert(quotationsNew.includes('SmartPicker'), 'Quotations/new uses SmartPicker for standards');

// 4. Test Gallery Page
console.log('\n[Phase 4] Gallery & Story Showcase');
const galleryPage = path.join(rootDir, 'src', 'app', '(admin)', 'smart-picker-gallery', 'page.tsx');
assert(fs.existsSync(galleryPage), 'Gallery page exists at src/app/(admin)/smart-picker-gallery/page.tsx');
const galleryContent = fs.readFileSync(galleryPage, 'utf8');
assert(galleryContent.includes('mode="modal"'), 'Gallery demonstrates mode="modal"');
assert(galleryContent.includes('mode="popover"'), 'Gallery demonstrates mode="popover"');
assert(galleryContent.includes('mode="inline"'), 'Gallery demonstrates mode="inline"');
assert(galleryContent.includes('selection="multi"'), 'Gallery demonstrates multi-select');

console.log('\n============================================================');
console.log(` ALL TESTS PASSED: ${passedTests}/${totalTests} checks verified!`);
console.log('============================================================\n');

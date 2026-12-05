# Comprehensive Bug & Codebase Accuracy Audit (`bugs.md`)

**Target:** `my-agent`, Agent Skills, Plugins & Workspace Integration  
**Audit Scope:** `my-agent/`, `plugins/ponytail`, `.agents/skills/Agent-Skills-for-Context-Engineering`, `.agents/skills/apple-design`, `.agents/skills/design-taste-frontend`, and actual workspace code (`backend/`, `frontend/`, `KeyGen/`, `VyavasthaData/`, `start.bat`, `start.py`)  
**Date:** October 2026  
**Auditor Mode:** Tester & Defensive Security Audit  

---

## 1. `my-agent` Accuracy & Reality Check Audit

This section cross-verifies the claims made inside [`my-agent/AGENTS.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/AGENTS.md), [`my-agent/README.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/README.md), and [`my-agent/docs/`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/docs) against the live production codebase.

### 1.1 "Top 5 Bugs to Fix First" Discrepancy Matrix

The primary developer guide [`my-agent/AGENTS.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/AGENTS.md) lists 5 priority bugs. **All 5 are either already fixed, non-existent, or reference non-existent files.**

| # | Bug Claimed in `AGENTS.md` | Actual Codebase Reality | Status |
|---|---|---|---|
| **1** | `FSM_DEV_MODE=1` bypasses authentication | `backend/.env` already sets `FSM_DEV_MODE=0`. The variable `FSM_DEV_MODE` is **never imported or referenced anywhere in Python source code**. Real auth relies on JWT tokens and the user table. | **Stale / Non-existent** |
| **2** | Hardcoded license secret in `services/license_service.py` | [`services/license_service.py`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/backend/services/license_service.py) is an unused orphan file never imported by any router. The real activation system uses the `invitation` table populated by [`KeyGen/keygen.py`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/KeyGen/keygen.py). | **Orphan / Hallucinated** |
| **3** | `/ledgers` route missing Sidebar | [`frontend/src/app/(admin)/ledgers/page.tsx`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/frontend/src/app/(admin)/ledgers/page.tsx) is located under the `(admin)` route group, which automatically wraps all pages in the admin `Sidebar`. | **Already Fixed** |
| **4** | Dark mode text contrast in quotation editor | High-contrast Tailwind classes (`text-slate-900 dark:text-white`) are already present in [`quotations/editor/page.tsx`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/frontend/src/app/(admin)/quotations/editor/page.tsx). | **Already Fixed** |
| **5** | Missing `Optional` in `print_engine/components.py` | The directory/file `backend/print_engine/components.py` **does not exist at all**. The actual PDF generation engine is [`backend/services/pdf_engine.py`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/backend/services/pdf_engine.py). | **Phantom / Hallucinated** |

---

### 1.2 Architecture & Infrastructure Hallucinations

1. **Database Architecture:**
   - **Documentation Claim:** [`docs/SYSTEM_BIBLE.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/docs/SYSTEM_BIBLE.md) and [`docs/backend/README.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/docs/backend/README.md) state the project uses multi-tenant PostgreSQL with `psycopg2` connection pools and `backend/encryption.py`.
   - **Reality:** No PostgreSQL instance or `psycopg2` dependencies exist in the repository. The project runs locally on **SQLite** databases (`nomo_data.db`, `quotepro.db`, `vyavastha.db`) managed via `sqlmodel` ORM.
2. **Domain Folders are 100% Empty:**
   - **Documentation Claim:** [`my-agent/docs/backend/domains/`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/docs/backend/domains) documents 16 domain packages (`accounting`, `sales`, `crm`, `inventory`, `hr_payroll`, etc.) and instructs agents to write domain models there.
   - **Reality:** All 16 directories in `backend/domains/*` are completely empty directories. All actual API routes are implemented directly in [`backend/routers/`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/backend/routers).
3. **Phantom MCP Server & Authelia SSO:**
   - **Documentation Claim:** [`my-agent/docs/mcp-server/`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/docs/mcp-server) and [`my-agent/docs/authelia/`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/docs/authelia) describe custom MCP tool servers and forward-auth Authelia integrations.
   - **Reality:** Neither Authelia configuration nor custom MCP servers exist in this repository.

---

### 1.3 Dummy Scripts & Empty Testing Suites

- **Scripts:**
  - [`my-agent/scripts/setup.ps1`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/scripts/setup.ps1): Only contains `Write-Host "Setup script"`.
  - [`my-agent/scripts/test.ps1`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/scripts/test.ps1): Only contains `Write-Host "Test script"`.
  - [`my-agent/scripts/validate.ps1`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/scripts/validate.ps1): Only contains `Write-Host "Validate script"`.
- **Tests:**
  - `my-agent/tests/unit/`, `tests/integration/`, and `tests/e2e/` are completely empty directories.
- **CI Workflow:**
  - [`my-agent/.github/workflows/ci.yml`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/my-agent/.github/workflows/ci.yml) executes a dummy `echo` command without running pytest or linting.

---

### 1.4 Active Workspace Security Contradictions

1. **Unprotected Cloudflare Token & Binaries:**
   - Root lacks a `.gitignore`. A live Cloudflare tunnel token is committed in plaintext at `cloudflare/tunnel_token.txt`, and binary `cloudflared.exe` is tracked directly in git.
2. **Hardcoded Production Secret in Launcher:**
   - [`start.bat`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/start.bat) sets:
     `SECRET_KEY=nomo-vyavastha-prod-secret-9a3c2b8e7d6f5a4b`.
3. **Startup Rule Violation:**
   - [`start.py`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/start.py) executes `reset_users.py` automatically on startup, directly violating `AGENTS.md` Rule #6 ("Never wipe user tables automatically").

---

## 2. Context Engineering Collection Bugs (`Agent-Skills-for-Context-Engineering`)

### 2.1 [CRITICAL] Remote Code Execution via Insecure `eval()` Sandbox
- **File:** [`03_full_optimization.py#L995`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/Agent-Skills-for-Context-Engineering/examples/interleaved-thinking/examples/03_full_optimization.py#L995)
- **Vulnerability:**
  ```python
  eval(expression, {"__builtins__": {}}, allowed_names)
  ```
- **Exploitation Mechanism:** In Python, passing `{"__builtins__": {}}` does **not** create a secure sandbox. Untrusted input expressions can inspect Python's object hierarchy to reach builtins and execute arbitrary OS commands:
  ```python
  ().__class__.__bases__[0].__subclasses__()[137]  # Gadget subclass accessing os / subprocess
  ```
- **Fix:** Replace `eval()` with `ast.literal_eval` or an explicit abstract syntax tree (AST) parser allowing only approved arithmetic operators.

---

### 2.2 [HIGH] Server-Side Request Forgery (SSRF) in Loop Step Script
- **File:** [`loop_step.py#L188-L219`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/Agent-Skills-for-Context-Engineering/researcher/scripts/loop_step.py#L188-L219)
- **Vulnerability:** `urllib.request.urlopen(url)` issues arbitrary GET requests without validating destination IP addresses.
- **Exploitation Mechanism:** Malicious prompt outputs or untrusted links can force the agent to probe internal endpoints (`127.0.0.1`, `localhost`), cloud metadata services (`169.254.169.254`), or private RFC 1918 networks (`10.0.0.0/8`, `192.168.0.0/16`).
- **Fix:** Pre-resolve DNS, verify IPs are globally routable, block internal CIDR ranges, and disallow redirects to internal networks.

---

### 2.3 [HIGH] Windows Crash in File Verification (`O_BINARY` Missing)
- **Files:**
  - [`export_policy.py#L118-L122`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/Agent-Skills-for-Context-Engineering/researcher/scripts/export_policy.py#L118-L122)
  - [`artifact_store.py#L274`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/Agent-Skills-for-Context-Engineering/researcher/scripts/artifact_store.py#L274)
- **Vulnerability:** `os.open(path, os.O_RDONLY)` opens files in text mode on Windows.
- **Impact:** The Windows C-runtime automatically translates `\r\n` to `\n`, making the byte count returned by `os.read()` smaller than `os.fstat().st_size`. The script throws a fatal exception: `SOURCE_CHANGED: source changed while it was being read`.
- **Fix:**
  ```python
  os.open(path, os.O_RDONLY | getattr(os, "O_BINARY", 0))
  ```

---

### 2.4 [MEDIUM] Git Checkouts Invalidate Deterministic Constitution Hashes
- **Files:** [`schema_contract.py#L438`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/Agent-Skills-for-Context-Engineering/researcher/scripts/schema_contract.py#L438), [`Constitution.load()`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/Agent-Skills-for-Context-Engineering/governance/constitution.py)
- **Vulnerability:** Missing `.gitattributes`. Git checkouts on Windows default to CRLF line endings, altering file byte contents and causing deterministic SHA-256 integrity checks to fail.
- **Fix:** Create a root `.gitattributes` file specifying `* text=auto eol=lf`.

---

## 3. Ponytail Plugin & Ecosystem Bugs (`plugins/ponytail`)

### 3.1 [HIGH] Shell Command Injection in Skill Publishing Script
- **File:** `C:\Users\shado\.gemini\config\plugins\ponytail\scripts\publish-openclaw-skills.js#L47-L65`
- **Vulnerability:** CLI arguments are filtered through a loose regex and concatenated directly into a string executed with `execSync(cmdline, { shell: true })`.
- **Impact:** Arguments containing shell operators or command substitution can break out and execute arbitrary commands in the host shell.
- **Fix:** Use `execFileSync` or `spawnSync` with an array of arguments and `{ shell: false }`.

---

### 3.2 [HIGH] Sticky Review Mode Lock
- **Files:**
  - `hooks/ponytail-mode-tracker.js#L31-L33`
  - `hooks/ponytail-config.js#L78-L92`
- **Vulnerability:** Running `/ponytail-review` writes `'review'` mode to session configuration. However, `isDeactivationCommand` in `ponytail-config.js` only checks for `"stop ponytail"` and `"normal mode"`. The documented command `"stop ponytail-review"` is not matched, permanently locking the agent in review mode.
- **Fix:** Add `"stop ponytail-review"` and `/ponytail off` to `isDeactivationCommand`.

---

### 3.3 [HIGH] Prompt Bullet Stripping Bug in Python Implementation
- **File:** `__init__.py#L80`
- **Vulnerability:** The regex `r"^-\s*([^:]+):\s*"` lacks the trailing quote check present in `ponytail-instructions.js#L32` (`^-\s*([^:]+):\s*"`).
- **Impact:** Any user rule bullet starting with `- Full:`, `- Lite:`, or `- Ultra:` gets stripped during prompt normalization.
- **Fix:** Align regex with reference implementation: `re.compile(r"^-\s*([^:]+):\s*\"")`.

---

### 3.4 [MEDIUM] Windows PowerShell 5.1 Incompatibility in Uninstall Script
- **File:** `scripts/uninstall.js#L36-L47`
- **Vulnerability:** Re-joins statusline commands using ` && `. On Windows PowerShell 5.1, `&&` is unsupported syntax and throws a parsing error.
- **Fix:** Use `;` or distinct command blocks.

---

## 4. Design Skills Bugs (`apple-design` & `design-taste-frontend`)

### 4.1 [HIGH] Unhandled Null Field Crash in HIG Fetcher
- **File:** [`pull-hig.mjs#L429-L438`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/apple-design/scripts/pull-hig.mjs#L429-L438)
- **Vulnerability:** `resolveSpans(rows, extendedData = {})` crashes with `TypeError: Cannot read properties of null` when Apple API returns `extendedData: null`. Default parameters in JavaScript only trigger when undefined, not null.
- **Fix:** Add fallback: `const data = extendedData || {};`.

---

### 4.2 [HIGH] Frontmatter Trigger Collision
- **Files:** [`apple-design/SKILL.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/apple-design/SKILL.md) & [`design-taste-frontend/SKILL.md`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/design-taste-frontend/SKILL.md)
- **Vulnerability:** Both skills claim generic triggers like `"review my design"` and `"make this look less generic"`.
- **Impact:** Causes unpredictable agent tool/skill activations.
- **Fix:** Restrict `apple-design` to Apple platforms (macOS, iOS, SF Symbols, Liquid Glass, HIG) and let `design-taste-frontend` handle generic web frontend audits.

---

### 4.3 [MEDIUM] Non-Existent NPM Package Recommendations
- **File:** [`design-taste-frontend/SKILL.md#L1022`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/design-taste-frontend/SKILL.md#L1022)
- **Vulnerability:** Recommends installing `@atlaskit/card`, which returns HTTP 404 on the official npm registry (the correct package is `@atlaskit/primitives`).
- **File:** [`design-taste-frontend/SKILL.md#L92`](file:///c:/Users/shado/Documents/GitHub/New%20Stable/.agents/skills/design-taste-frontend/SKILL.md#L92)
- **Vulnerability:** Suggests `polaris.js`, an obsolete 3rd-party library by `imrefazekas`, instead of `@shopify/polaris`.

---

## 5. Summary Action Matrix

```mermaid
graph TD
    A["Fix Critical Security (RCE, Shell Inj, Plaintext Tokens)"] --> B["Fix Windows Crashes (O_BINARY, Line Endings)"]
    B --> C["Align my-agent Documentation with SQLite Reality"]
    C --> D["Clean Stale/Hallucinated Bugs from AGENTS.md"]
```

---

## 6. Remediation & Verification Log (All Patches Applied)

| Item / Finding | Affected File | Remediation Applied | Recheck Result |
|---|---|---|---|
| **Root Git Protection** | `.gitignore` | Created root `.gitignore` ignoring `.env`, `*.db`, Cloudflare tokens, and binaries. | **VERIFIED CLEAN** |
| **User Data Preservation** | `start.py` | Added conditional check and `--reset-users` CLI flag to prevent user table wipe on boot. | **VERIFIED CLEAN** |
| **Predictable Token in Launcher** | `start.bat` | Reads `FSM_SECRET_KEY` from `backend\.env` dynamically instead of hardcoding. | **VERIFIED CLEAN** |
| **Critical RCE via `eval()`** | `03_full_optimization.py` | Replaced unsafe `eval()` with strict AST mathematical evaluator. | **VERIFIED CLEAN** |
| **SSRF in Research Fetcher** | `loop_step.py` | Added IP validation blocking private CIDR, loopback, and metadata endpoints. | **VERIFIED CLEAN** |
| **Windows Text-Mode Crash** | `export_policy.py`, `artifact_store.py` | Added `O_BINARY` flag to all `os.open` calls to prevent `SOURCE_CHANGED` crashes. | **VERIFIED CLEAN** |
| **NTFS Permission Warning** | `build_inventory.py` | Added `os.name != "nt"` guard on POSIX executable bit checks. | **VERIFIED CLEAN** |
| **Git Line-Ending Divergence** | `.gitattributes` | Created `.gitattributes` with `eol=lf` to preserve SHA-256 hash contracts. | **VERIFIED CLEAN** |
| **Shell Command Injection** | `publish-openclaw-skills.js` | Eliminated string concatenation; uses array-based arguments. | **VERIFIED CLEAN** |
| **Sticky Review Mode Trap** | `ponytail-config.js`, `ponytail-mode-tracker.js` | Added matching for `stop ponytail-review`, `/ponytail-review off`, and variants. | **VERIFIED CLEAN** |
| **Prompt Bullet Regex Bug** | `__init__.py` | Enforced runtime mode invariant and aligned quote pattern with reference JS. | **VERIFIED CLEAN** |
| **PowerShell Statusline Error** | `uninstall.js` | Uses `;` instead of `&&` when targeting PowerShell statusline commands. | **VERIFIED CLEAN** |
| **Null API Field Crash** | `pull-hig.mjs` | Added `extendedData || {}` guard in `resolveSpans`. | **VERIFIED CLEAN** |
| **Argument Swallowing in Crawl** | `pull-hig.mjs` | Replaced flawed `reduce` with standard indexed CLI argument parser. | **VERIFIED CLEAN** |
| **Trigger Description Conflict** | `apple-design/SKILL.md` | Refined frontmatter description to Apple/native platforms. | **VERIFIED CLEAN** |
| **Hallucinated NPM Packages** | `design-taste-frontend/SKILL.md` | Fixed package references to `@atlaskit/primitives` and `@shopify/polaris`. | **VERIFIED CLEAN** |
| **Stale Bugs & Architecture** | `my-agent/AGENTS.md` | Removed hallucinated Top 5 bugs; documented SQLite + SQLModel stack. | **VERIFIED CLEAN** |


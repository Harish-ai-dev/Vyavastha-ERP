# Directory Scope & Strategic Plan: Nomo AI Assistant Subsystem

> **Directory**: `backend/modules/nomo_ai/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Luna, Aria, Quinn)

---

## 1. Directory Purpose & Scope
The Nomo AI Subsystem provides context-aware operational intelligence, automated report narration, natural language query translation, and data leak prevention within Vyavastha ERP.

---

## 2. Component & File Inventory
* `service.py`: Core AI orchestration engine, context assembly, and security guardrails.
* `router.py`: REST endpoints for chat assistance, quotation summaries, and financial narratives.
* `schemas.py`: Input prompt and structured AI response schemas.
* `guards.py`: Security Claw regex filters blocking data exfiltration and prompt injection attempts.

---

## 3. Identified Problems & Technical Gaps
1. **Context Window Sizing**: Long conversation histories are passed uncompressed, risking token limit exhaustion on large transaction sets.
2. **Deterministic Tool Invocation**: AI responses currently generate prose; users would benefit from direct tool execution (e.g. "Create quotation for Acme Corp with 10 smoke detectors").
3. **Strict Sandboxing**: AI requests must be strictly scoped to the active tenant's data, with zero visibility into other tenants' records.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 9.1: Semantic Context Compression
* Implement conversation sliding-window memory with automated summarization for conversations $> 10$ turns.
* Pass only compressed semantic summaries to preserve token budgets.

### Plan 9.2: Function Calling / Tool Dispatch Matrix
* Introduce structured tool schemas:
  - `create_quotation_draft(client_name, items)`
  - `check_stock_balance(item_sku, warehouse)`
  - `get_receivable_summary()`
* Allows users to trigger real ERP workflows via natural language commands.

### Plan 9.3: RLS Context Enforcement in AI Prompts
* Every query executed on behalf of the AI assistant strictly inherits the user's transaction session (`set_config('app.tenant_id')`), making cross-tenant data leakage physically impossible.

---

## 5. Action Items (Awaiting Finalization)
- [ ] Implement sliding-window context compression in `service.py`.
- [ ] Add structured function calling tools for quotation and inventory actions.
- [ ] Add benchmark regression tests for prompt injection defenses.

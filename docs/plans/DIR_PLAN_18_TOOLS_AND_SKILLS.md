# Directory Scope & Strategic Plan: Master Tooling Hub & Agent Ecosystem (Pure Class-Based Architecture)

> **Directory**: `tools/`  
> **Status**: **PLANNED (Awaiting User Finalization — No Execution)**  
> **Author**: Engineering Council (Aria, Luna, Dep)  
> **Pattern**: Pure Object-Oriented Single-Responsibility Classes (OOP) & AgentFolio Autonomous Discovery

---

## 1. Directory Purpose & Scope
`tools/` consolidates all developer utilities, cryptographic license key generation, agent skills cataloging, remote tunneling services, and autonomous agent coordination into a unified, version-controlled developer workspace. Every tool is structured as a typed, single-responsibility class with both interactive and headless CLI interfaces.

---

## 2. Universal Class & Object Inventory
* `tools/keygen/`:
  - `class LicenseKeyGenerator`: Generates ed25519/HMAC encrypted activation keys with tamper-proof payload embeds (tenant ID, email, expiry timestamp, hardware hash).
  - `class HardwareFingerprintResolver`: Computes machine-bound hardware hashes from motherboard UUID and CPU IDs for single-seat node-locked licenses.
* `tools/skills/`:
  - `class SkillsRegistryManager`: Semantic catalog manager indexing 1000+ skills in `.agents/skills/`, supporting multi-tag search, frontmatter extraction, and dependency checks.
* `tools/tunnel/`:
  - `class NomoTunnelSupervisor`: Orchestrates Cloudflare Tunnel and Ngrok daemons for secure remote access to ERP (`20202`), Admin (`7450`), or Backend (`20203`).
* `tools/agent/`:
  - `class AgentFolioOrchestrator`: Implements AgentFolio patterns for discovering, benchmarking, and governing autonomous AI agents. Manages autonomy boundaries, input/output schemas, and human-in-the-loop review checkpoints.

---

## 3. Identified Problems & Technical Gaps
1. **Interactive-Only KeyGen**: `keygen.py` currently requires keyboard prompts (`input()`), preventing headless scripted provisioning in automated CI/CD pipelines.
2. **Linear Skill Search**: `manage_skills.py` uses simple substring search, missing relevant skills described with alternate terms.
3. **Agent Autonomy Boundaries**: Autonomous tool executions need explicit safety boundaries and human-in-the-loop confirmation gates for write actions.

---

## 4. Engineered Solutions & Strategic Improvement Plan

### Plan 18.1: `LicenseKeyGenerator` Headless & Scripted Engine
* Encapsulates key generation in a class supporting both CLI flags and library invocation:
  ```powershell
  python tools/keygen/keygen.py --validity 1year --email admin@enterprise.com --quiet
  ```
* Supports programmatic key provisioning during tenant onboarding.

### Plan 18.2: `SkillsRegistryManager` Multi-Tag Semantic Index
* Parses YAML frontmatter across all skills in `.agents/skills/`.
* Builds an in-memory index categorized by domain (`#database`, `#accounting`, `#security`, `#frontend`, `#ai`).

### Plan 18.3: `AgentFolioOrchestrator` Implementation
* Formulates agent roles, autonomy models (one-shot, multi-step, tool-using, human-in-the-loop), and integration surfaces per AgentFolio architecture:
  ```python
  class AgentFolioOrchestrator:
      """Governs autonomous agents using AgentFolio discovery and safety frameworks."""
      
      @classmethod
      def execute_plan_with_oversight(cls, agent_spec: AgentSpec, task_prompt: str) -> AgentRunResult:
          # Step 1: Pre-flight permission verification
          # Step 2: Sandboxed tool execution with read-only defaults
          # Step 3: Human confirmation required for destructive actions (drop table, delete backup)
          ...
  ```

---

## 5. Action Items (Awaiting Finalization)
- [ ] Refactor `tools/keygen/` into `LicenseKeyGenerator` class with `--quiet` and `--headless` flags.
- [ ] Refactor `tools/skills/` into `SkillsRegistryManager` with categorized tagging.
- [ ] Refactor `tools/tunnel/` into `NomoTunnelSupervisor` class.
- [ ] Integrate `AgentFolioOrchestrator` for autonomous agent governance.

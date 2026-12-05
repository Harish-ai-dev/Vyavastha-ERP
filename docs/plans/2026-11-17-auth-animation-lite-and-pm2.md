# Auth Animation Lite & PM2 Production Orchestration Implementation Plan

> **Execution:** Follow this plan task-by-task within the user-authorized scope. If the installed environment provides an executing-plans skill, read it before use; this catalog entry does not bundle that dependency.

**Goal:** Replace the empty/static right-hand layout in the auth stage with a GPU-composited lightweight animated visual (`AuthAnimatedVisual`), eliminate layout blank space, and establish enterprise PM2 process management on Windows for sub-millisecond production launch.

**Architecture:** Use hardware-composited Framer Motion animations (CSS transforms/opacity only, zero WebGL/Canvas overhead) in `AuthAnimatedVisual` mounted directly into `IsometricAuthStage`. For process management, configure CommonJS `ecosystem.config.cjs` and a dedicated Node runner `backend/start.cjs` so PM2 natively orchestrates Next.js (port 20202) and FastAPI (port 20203) on Windows without CMD/PowerShell wrapper vulnerabilities or Defender ASR blocks.

**Tech Stack:** Next.js 16 (Turbopack, production `next start`), React 19, Framer Motion, Tailwind CSS, PM2, Node.js v22, FastAPI / Uvicorn, PostgreSQL 15+.

---

### Task 1: Integrate `<AuthAnimatedVisual />` and Eliminate Stage Blank Space

**Files:**
- Modify: `frontend/src/features/auth/isometric-auth-stage.tsx:1-300`
- Reference: `frontend/src/features/auth/auth-animated-visual.tsx`

**Step 1: Check existing component availability**
Verify `frontend/src/features/auth/auth-animated-visual.tsx` compiles and exports `AuthAnimatedVisual`.

**Step 2: Update `IsometricAuthStage`**
Import `AuthAnimatedVisual` into `isometric-auth-stage.tsx`.
Replace the static feature card grid in the right column with `<AuthAnimatedVisual mode={activeTab} />`.
Tighten outer layout constraints from `max-w-7xl` to a balanced `max-w-6xl xl:max-w-6xl` with auto vertical centering so the screen feels cohesive and eliminates excessive blank space.

**Step 3: Verification**
Run `npm run build` in `frontend` to verify zero TypeScript or Turbopack compilation errors.

---

### Task 2: Configure PM2 Ecosystem for Windows Dual-Process Orchestration

**Files:**
- Create: `ecosystem.config.cjs`
- Create: `backend/start.cjs`

**Step 1: Create `backend/start.cjs`**
Write a lightweight CommonJS Node wrapper that executes Python Uvicorn (`python -m uvicorn main:app --host 127.0.0.1 --port 20203`) with standard I/O inheritance and `windowsHide: true`.

**Step 2: Create `ecosystem.config.cjs`**
Configure two applications:
1. `vyavastha-backend`: Port 20203, cwd `./backend`, script `start.cjs`, interpreter `node`.
2. `vyavastha-frontend`: Port 20202, cwd `./frontend`, script `./node_modules/next/dist/bin/next`, args `start -H 127.0.0.1 -p 20202`, interpreter `node`, env `NODE_ENV: "production"`.

**Step 3: Verification**
Validate syntax and configuration using Node: `node -c ecosystem.config.cjs` and `node -c backend/start.cjs`.

---

### Task 3: Create `.claude/commands/` and `.claude/scripts/` Management Tooling

**Files:**
- Create: `.claude/commands/pm2-all.md`
- Create: `.claude/commands/pm2-all-stop.md`
- Create: `.claude/commands/pm2-all-restart.md`
- Create: `.claude/commands/pm2-20202.md`
- Create: `.claude/commands/pm2-20202-stop.md`
- Create: `.claude/commands/pm2-20202-restart.md`
- Create: `.claude/commands/pm2-20203.md`
- Create: `.claude/commands/pm2-20203-stop.md`
- Create: `.claude/commands/pm2-20203-restart.md`
- Create: `.claude/commands/pm2-logs.md`
- Create: `.claude/commands/pm2-status.md`
- Create: `.claude/scripts/pm2-logs-20202.ps1`
- Create: `.claude/scripts/pm2-logs-20203.ps1`
- Create: `.claude/scripts/pm2-monit.ps1`

**Step 1: Write command Markdown files**
Add standard CLI command wrappers referencing `npx pm2` / `pm2` for Windows compatibility.

**Step 2: Write PowerShell scripts**
Add interactive log streaming and monitoring scripts with color-coded status output.

---

### Task 4: Update Documentation and Production Guidelines

**Files:**
- Modify: `CLAUDE.md`

**Step 1: Document PM2 workflow**
Add the PM2 service architecture table, startup/shutdown procedures, port allocations (20202 / 20203), and zero-SQLite verification in `CLAUDE.md`.

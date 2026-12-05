# Master Tooling Hub & Developer Utilities Manual

## 1. Executive Summary
The `tools/` master directory consolidates all developer utilities, license generation tools, agent skills management, and remote tunneling scripts into a unified, version-controlled hub.

---

## 2. Directory Inventory

```
tools/
├── agent/                 # Autonomous agent tools & sub-agent configurations
├── keygen/                # Enterprise activation key generator (PostgreSQL 18)
│   ├── generate_key.bat   # 1-click launcher for keygen.py
│   └── keygen.py          # Cryptographic key provisioning engine
├── skills/                # Specialized agent skills catalog & manager
│   ├── README.md          # Skills index
│   └── manage_skills.py   # CLI tool to list and search 1000+ skills
└── tunnel/                # Secure port tunneling utilities
    └── secure_tunnel.bat  # Cloudflare Tunnel / Ngrok port exposure launcher
```

---

## 3. Tool Guides & Operational Usage

### Tool 1: Enterprise KeyGen Engine (`tools/keygen/`)
* **Purpose**: Generates cryptographically validated SuperAdmin activation keys directly in Supabase PostgreSQL 18.
* **Usage**:
  ```bat
  cd tools\keygen
  generate_key.bat
  ```
  Or via Python:
  ```powershell
  backend\venv\Scripts\python.exe tools\keygen\keygen.py
  ```
* **Options**:
  - `[1] 1 Minute` (Testing & sandbox validation)
  - `[2] 1 Hour` (Short-lived evaluation)
  - `[3] 24 Hours` (1-Day trial)
  - `[4] 7 Days` (Standard evaluation)
  - `[5] 1 Year` (Annual enterprise license)
  - `[6] Permanent` (Unlimited lifetime access)

---

### Tool 2: Skills Manager CLI (`tools/skills/manage_skills.py`)
* **Purpose**: Inspects, filters, and searches the 1000+ specialized agent skills available in `.agents/skills/`.
* **Usage**:
  ```powershell
  # Search skills by keyword
  python tools/skills/manage_skills.py --search postgres
  python tools/skills/manage_skills.py --search security

  # List all 1000+ available skills
  python tools/skills/manage_skills.py --list
  ```

---

### Tool 3: Secure Remote Tunnel (`tools/tunnel/secure_tunnel.bat`)
* **Purpose**: Safely exposes local ERP ports to remote mobile devices or testing clients over secure encrypted tunnels using Cloudflare Tunnel (`cloudflared`) or Ngrok.
* **Usage**:
  ```bat
  # Expose ERP Frontend (Port 20202)
  tools\tunnel\secure_tunnel.bat erp

  # Expose NOMO-ADMIN Control Portal (Port 7450)
  tools\tunnel\secure_tunnel.bat admin

  # Expose Backend API Gateway (Port 20203)
  tools\tunnel\secure_tunnel.bat backend
  ```

---

### Tool 4: Agent Operations (`tools/agent/`)
* **Purpose**: Contains autonomous assistant tools, test suites, and sub-agent task definitions used during development and automated code audits.

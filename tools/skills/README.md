# Unified Skills & Agent Capabilities Catalog

This directory provides the central developer interface to all specialized agent skills.

## Skills Source of Truth
The canonical skill definitions are managed in `.agents/skills/` (1000+ skills).

## Capabilities Hub
- **Database & Architecture**: `supabase`, `postgresql-cli`, `architect-review`, `backend-patterns`
- **Security & Red-Teaming**: `sast-scanning`, `container-hardening`, `dast-scanning`, `aws-iam-best-practices`
- **Testing & Verification**: `tdd-workflow`, `webapp-testing`, `e2e-testing`
- **Frontend & UX**: `react-patterns`, `nextjs-best-practices`, `tailwind-patterns`

## Management CLI
Run:
```bash
python tools/skills/manage_skills.py --list
python tools/skills/manage_skills.py --search <keyword>
```

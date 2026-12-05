## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

---

## PM2 Process Orchestration (Windows & Production)

| Service | Port | Directory | Process / Runner | Memory Limit |
|---|---|---|---|---|
| `vyavastha-backend` | 20203 | `./backend` | `start.cjs` -> Python Uvicorn | 500MB |
| `vyavastha-frontend` | 20202 | `./frontend` | `next start` (Pre-compiled Turbopack) | 800MB |

### Quick Commands

```powershell
# Start all services
npx pm2 start ecosystem.config.cjs

# Check status
npx pm2 status

# Restart / Stop all
npx pm2 restart all
npx pm2 stop all

# Tail logs
npx pm2 logs --lines 100
```


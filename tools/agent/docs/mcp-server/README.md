# MCP Server Documentation

## Overview
This directory contains a Model Context Protocol (MCP) server built using `FastMCP`. The server connects AI agents directly to the Vyavastha backend, exposing the database, API routes, testing frameworks, and business logic (tax engine, document generation). 

## Connecting from an AI Agent
AI agents can connect to this MCP server to gain direct operational control and introspection capabilities over the Vyavastha environment. Agents interact with the tools natively exposed by the server.

## Exposed Tools (`server.py`)
The `server.py` file exposes 14 tools using the `@mcp.tool()` decorator:

1. **`db_query(sql: str, max_rows: int = 200) -> str`**
   - **Description:** Executes read-only SQL queries on the database. Blocks write keywords.
2. **`list_tables() -> str`**
   - **Description:** Lists all tables in the public schema and their row counts.
3. **`list_api_routes() -> str`**
   - **Description:** Introspects the FastAPI backend to list all available API routes.
4. **`call_api(method: str, path: str, json_body: str = "", base_url: str = "http://127.0.0.1:8001") -> str`**
   - **Description:** Makes direct HTTP requests to the running dev server API endpoints.
5. **`run_backend(action: str = "status", port: int = 8001) -> str`**
   - **Description:** Starts, stops, or checks the status of the FastAPI backend via Uvicorn.
6. **`tail_server_log(lines: int = 80) -> str`**
   - **Description:** Reads the last N lines of `backend/server.log`.
7. **`run_tests() -> str`**
   - **Description:** Triggers `pytest` for the backend application.
8. **`calc_tax(base_amount: float, tax_rate: float, home_state: str, place_of_supply: str = "") -> str`**
   - **Description:** Computes GST tax logic based on state locations.
9. **`generate_document(engine: str, context_json: str) -> str`**
   - **Description:** Generates sample PDF documents (invoice, quotation, purchase order).
10. **`prisma_schema_summary() -> str`**
    - **Description:** Summarizes models in the Next.js Prisma schema.
*(Other internal utilities include `_load_env`, `_db_connect`, `_find_backend_pid`, and `_port_in_use`)*

## Core Use Cases
- **Database Querying:** Seamlessly inspect production or dev data via read-only SQL.
- **API Testing & Introspection:** Discover routes and simulate requests to the backend.
- **Log Monitoring:** Tail server logs dynamically without SSH.
- **Business Logic Simulation:** Generate PDFs or calculate taxes to verify engine behavior.

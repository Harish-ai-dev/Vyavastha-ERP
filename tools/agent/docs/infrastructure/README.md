# Infrastructure Overview

## System Architecture

Vyavastha utilizes a decoupled micro-architecture integrating modern web and backend technologies, securely exposed to the internet via Cloudflare.

```mermaid
flowchart LR
    Browser[Web Browser / Client]
    
    subgraph Cloudflare
        Tunnel[Cloudflare Tunnel]
    end

    subgraph Local Server Environment
        NextJS[Next.js Frontend\nPort 3000]
        FastAPI[FastAPI Backend\nPort 8001]
        PostgreSQL[(PostgreSQL DB\nPort 5432)]
        Authelia[Authelia SSO/IdP\nPort 9091]
        MCP[FastMCP Server]
    end
    
    AIAgent[AI Agent]

    Browser -->|HTTPs vyavastha.space| Tunnel
    Tunnel --> NextJS
    NextJS --> FastAPI
    FastAPI --> PostgreSQL
    Browser -->|Auth redirect| Authelia
    
    AIAgent --> MCP
    MCP --> FastAPI
    MCP --> PostgreSQL
```

## Component Port Reference
- **Next.js Frontend:** `3000`
- **FastAPI Backend:** `8001`
- **PostgreSQL Database:** `5432`
- **Authelia (SSO/OIDC):** `9091`

## How to Start All Services
To launch the complete infrastructure:
1. **Ensure Database is Running:** Start the PostgreSQL service locally on port 5432.
2. **Start Authelia:** Run the Authelia process targeting `configuration.yml` on port 9091.
3. **Start Application & Tunnel:** Execute `cloudflare\online.bat`. This will:
   - Start the FastAPI backend on port 8001.
   - Start the Next.js frontend on port 3000.
   - Establish the Cloudflare Tunnel, mapping `vyavastha.space` to the local Next.js frontend.

## Dev vs Production Setup
- **Development Setup:** Services run locally without HTTPS encryption (using `127.0.0.1`), relying on tools like SQLite (during early phases) and local dev servers.
- **Production Setup:** Uses PostgreSQL for robust transactions, enforces HTTPS via Cloudflare Tunnel (`vyavastha.space`), relies on Authelia for secured OIDC authentication, and uses deployed/containerized environments with zero-downtime over-the-air (OTA) updates.

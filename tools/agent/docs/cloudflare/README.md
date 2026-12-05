# Cloudflare Tunnel Infrastructure

## Overview
A Cloudflare Tunnel is used to securely expose the local Vyavastha application (FastAPI backend and Next.js frontend) to the internet without opening inbound ports on the local firewall. It allows external access via a consistent public domain (`vyavastha.space`).

## Directory Files

- `README.md`: Documentation for the Cloudflare setup, quick start instructions, and system architecture.
- `cloudflare_setup.bat`: Windows batch script run once to install `cloudflared.exe`, log into Cloudflare, clean old tunnels, create a new persistent tunnel, configure DNS routing, and generate the local tunnel configuration.
- `online.bat`: Starts the FastAPI backend (port 8001), Next.js frontend (port 3000), and the Cloudflare tunnel. Checks if a permanent config exists, otherwise uses a temporary tunnel.
- `clean_tunnels.ps1`: PowerShell script to iteratively delete existing 'vyavastha' tunnels (runs delete command 3 times to handle duplicates).
- `get_tunnel_id.ps1`: PowerShell script that extracts the UUID of the tunnel from the raw output log (`tunnel_output.txt`) and saves it to `tunnel_id.txt`.
- `config.yml`: Auto-generated YAML configuration specifying the tunnel name, credentials file, and ingress rules.
- `tunnel_token.txt`: Contains a single UUID acting as a secret token or tunnel ID.

## Step-by-Step Tunnel Startup
1. Run `cloudflare_setup.bat` (first time only) to install `cloudflared`, authenticate, create the tunnel, and configure DNS.
2. Run `online.bat` to launch the entire stack. This script will:
   - Start the FastAPI backend on `127.0.0.1:8001`
   - Start the Next.js frontend on `127.0.0.1:3000`
   - Start the Cloudflare Tunnel using `config.yml`

## Exposed Ports & DNS Routing
The tunnel securely exposes local services to the internet:
- **Next.js Frontend:** `127.0.0.1:3000` is mapped to the main domain `vyavastha.space`.
- **FastAPI Backend:** Runs locally on `8001` (Note: README mentions 8000, but scripts use 8001).
- **Authelia:** Runs locally on `9091` for authentication.

## Security Warning
> [!CAUTION]
> A tunnel token/UUID is committed to the repository in plaintext (`tunnel_token.txt`). If this is an active token, it could allow unauthorized users to hijack the tunnel routing.

## Rotating the Token
To rotate the token/tunnel credentials:
1. Revoke the existing tunnel token from the Cloudflare Zero Trust dashboard.
2. Delete the local `tunnel_token.txt` and credentials JSON file in `~/.cloudflared/`.
3. Run `clean_tunnels.ps1` to clear old tunnel data.
4. Re-run `cloudflare_setup.bat` to generate a fresh tunnel and new token.

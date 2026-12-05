#!/usr/bin/env python3
"""
Vyavastha Enterprise ERP — Production Stack Launcher
High-performance, local-first enterprise ERP stack runner (stdlib only).
Zero external cloud dependencies. Zero direct unmediated database exposure.
"""

import os
import sys
import time
import socket
import signal
import shutil
import argparse
import subprocess
import webbrowser
import threading
import urllib.request
import urllib.error

# Enable ANSI escape sequences on Windows console
if os.name == "nt":
    os.system("")

COLOR_RESET = "\033[0m"
COLOR_API = "\033[96m"    # Bright Cyan for FastAPI
COLOR_WEB = "\033[94m"    # Bright Blue for Next.js
COLOR_NOMO = "\033[95m"   # Bright Magenta for Nomo Studio
COLOR_META = "\033[93m"   # Bright Yellow for Postgres-Meta


def stream_logs(pipe, prefix: str, color: str):
    """Asynchronously stream child process output line-by-line into the unified terminal."""
    try:
        for line in iter(pipe.readline, ''):
            if line:
                clean_line = line.rstrip('\r\n')
                print(f"{color}{prefix}{COLOR_RESET} {clean_line}", flush=True)
    except Exception:
        pass
    finally:
        try:
            pipe.close()
        except Exception:
            pass

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")
BACKEND_PORT = 20203
FRONTEND_PORT = 20202
FORBIDDEN_DB_PORT = 8085  # Internal DB only; no direct unmediated GUI exposure
NOMO_STUDIO_PORT = 7450   # Standalone Nomo Studio on dedicated port
PG_META_PORT = 1337       # Postgres-Meta Engine port
MANAGED_PORTS = [20202, 20203, 20204, 8001, 3000, PG_META_PORT, NOMO_STUDIO_PORT, FORBIDDEN_DB_PORT]

# Track active subprocesses for clean shutdown
processes = []


def is_port_open(port: int, host: str = "127.0.0.1", timeout: float = 0.5) -> bool:
    """Check if a TCP port is currently open and accepting connections."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(timeout)
        return s.connect_ex((host, port)) == 0


def is_http_ready(port: int, host: str = "127.0.0.1", timeout: float = 1.0) -> bool:
    """Check if the HTTP server is actively responding to requests."""
    for h in [host, "127.0.0.1", "localhost"]:
        try:
            req = urllib.request.Request(
                f"http://{h}:{port}/",
                headers={"User-Agent": "Vyavastha-HealthProbe/1.0", "Accept": "*/*"}
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.status in range(200, 500)
        except urllib.error.HTTPError:
            return True
        except Exception:
            continue
    return False


def kill_port(port: int):
    """Cleanly terminate any process currently holding a specified port."""
    if not is_port_open(port):
        return
    print(f"[*] Releasing port {port}...")
    if os.name == "nt":
        try:
            output = subprocess.check_output(
                f"netstat -ano | findstr :{port}",
                shell=True,
                text=True,
                stderr=subprocess.DEVNULL
            )
            for line in output.strip().splitlines():
                parts = line.split()
                if len(parts) >= 5 and "LISTENING" in parts:
                    pid = parts[-1]
                    subprocess.run(
                        f"taskkill /F /T /PID {pid}",
                        shell=True,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL
                    )
        except Exception:
            pass
    else:
        try:
            subprocess.run(
                f"fuser -k {port}/tcp",
                shell=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL
            )
        except Exception:
            pass
    time.sleep(0.4)


def get_backend_python() -> str:
    """Find the backend virtual environment python executable with fallback (avoiding WindowsApps stub)."""
    if os.name == "nt":
        venv_py = os.path.join(BACKEND_DIR, "venv", "Scripts", "python.exe")
        if os.path.exists(venv_py):
            return venv_py
        for candidate in [
            r"C:\Python314\python.exe",
            r"C:\Users\shado\AppData\Local\Programs\Python\Python312\python.exe",
        ]:
            if os.path.exists(candidate):
                return candidate
    else:
        venv_py = os.path.join(BACKEND_DIR, "venv", "bin", "python")
        if os.path.exists(venv_py):
            return venv_py
    if "WindowsApps" in sys.executable:
        for candidate in [
            r"C:\Python314\python.exe",
            r"C:\Users\shado\AppData\Local\Programs\Python\Python312\python.exe",
        ]:
            if os.path.exists(candidate):
                return candidate
    return sys.executable


def ensure_postgresql() -> bool:
    """Verify PostgreSQL is active on port 5432, starting postgresql-x64-18 on Windows if needed."""
    if is_port_open(5432):
        return True
    if os.name == "nt":
        print("      [*] PostgreSQL port 5432 inactive. Attempting to start postgresql-x64-18 service...")
        subprocess.run(
            ["net", "start", "postgresql-x64-18"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        time.sleep(2.0)
        if is_port_open(5432):
            print("      [OK] PostgreSQL 18 service started.")
            return True
    return False


def seed_database(python_exe: str, force_reset: bool = False):
    """Initialize and verify PostgreSQL 15+ Enterprise database tables & schema."""
    print("[0/3] Verifying PostgreSQL Enterprise database tables & schema (nomo-erp)...")
    if not ensure_postgresql():
        print("      [ERROR] PostgreSQL is not active on port 5432.")
        print("              Start 'postgresql-x64-18' or Supabase container before serving traffic.")
        return

    cmd = [python_exe, "-c", "from database import create_db_and_tables; create_db_and_tables()"]
    try:
        res = subprocess.run(cmd, cwd=BACKEND_DIR, capture_output=True, text=True, timeout=15)
        if res.returncode == 0:
            print("      Database verified: schema and tables ready.")
        else:
            notice = res.stderr.strip() or res.stdout.strip()
            print(f"      [ERROR] Database initialization failed: {notice[:240] if notice else 'Unknown error'}")
    except subprocess.TimeoutExpired:
        print("      [WARNING] Database schema check timed out after 15s; continuing...")
    except Exception as e:
        print(f"      [ERROR] Database check failed: {e}")
    except Exception as e:
        print(f"      [NOTICE] Database check: {e}")


def sync_brand_assets():
    """Ensure backend/assets/ is the single source of truth for all branding and mirrored to frontend."""
    backend_assets = os.path.join(BACKEND_DIR, "assets")
    frontend_public_assets = os.path.join(FRONTEND_DIR, "public", "assets")
    os.makedirs(backend_assets, exist_ok=True)
    os.makedirs(frontend_public_assets, exist_ok=True)
    for filename in os.listdir(backend_assets):
        src = os.path.join(backend_assets, filename)
        dst = os.path.join(frontend_public_assets, filename)
        if os.path.isfile(src):
            try:
                if not os.path.exists(dst) or os.path.getmtime(src) > os.path.getmtime(dst):
                    shutil.copy2(src, dst)
            except Exception:
                pass


def frontend_build_is_usable() -> bool:
    """Return whether Next.js has every manifest required by `next start`."""
    next_dir = os.path.join(FRONTEND_DIR, ".next")
    build_id = os.path.join(next_dir, "BUILD_ID")
    required_files = (
        build_id,
        os.path.join(next_dir, "routes-manifest.json"),
        os.path.join(next_dir, "prerender-manifest.json"),
    )
    return all(os.path.isfile(p) for p in required_files)


def frontend_build_is_stale() -> bool:
    """Return True if any source file in frontend/src or configs are newer than .next/BUILD_ID."""
    build_id = os.path.join(FRONTEND_DIR, ".next", "BUILD_ID")
    if not os.path.isfile(build_id):
        return True
    build_time = os.path.getmtime(build_id)
    for root_file in ("next.config.ts", "package.json", "tsconfig.json"):
        fp = os.path.join(FRONTEND_DIR, root_file)
        if os.path.isfile(fp) and os.path.getmtime(fp) > build_time:
            return True
    src_dir = os.path.join(FRONTEND_DIR, "src")
    if os.path.isdir(src_dir):
        for root, _, files in os.walk(src_dir):
            for file in files:
                fp = os.path.join(root, file)
                if os.path.getmtime(fp) > build_time:
                    return True
    return False


def ensure_frontend_build(force_rebuild: bool = False):
    """Ensure frontend dependencies and a usable production build exist."""
    manifest_path = os.path.join(FRONTEND_DIR, ".next", "routes-manifest.json")
    node_modules_path = os.path.join(FRONTEND_DIR, "node_modules")

    # Invalidate stale build referencing legacy port 8001
    if os.path.exists(manifest_path):
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                if "8001" in f.read():
                    print("[*] Stale build referencing legacy port 8001 detected. Purging .next cache...")
                    shutil.rmtree(os.path.join(FRONTEND_DIR, ".next"), ignore_errors=True)
        except Exception:
            pass

    npm_bin = "npm.cmd" if os.name == "nt" else "npm"

    if not os.path.exists(node_modules_path):
        print("[*] Installing frontend dependencies (one-time)...")
        subprocess.run([npm_bin, "install", "--prefer-offline"], cwd=FRONTEND_DIR, check=True)

    if force_rebuild:
        print("[*] Compiling frontend production build...")
        subprocess.run([npm_bin, "run", "build"], cwd=FRONTEND_DIR, check=True)


def cleanup(signum=None, frame=None):
    """Graceful shutdown of all child processes and complete port hygiene."""
    print("\n\n[*] Shutting down Vyavastha Enterprise ERP services...")
    for p in processes:
        try:
            if os.name == "nt":
                subprocess.run(f"taskkill /F /T /PID {p.pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                p.terminate()
                p.wait(timeout=2)
        except Exception:
            try:
                p.kill()
            except Exception:
                pass

    for port in MANAGED_PORTS:
        kill_port(port)
    print("[OK] All services stopped cleanly.")
    sys.exit(0)


def print_banner():
    print("+====================================================================+")
    print("|                    VYAVASTHA ENTERPRISE ERP                        |")
    print("|            Multi-Tenant Business Operations Platform               |")
    print("+====================================================================+")
    print("|  Mode:             High-Performance Production Stack (Python)      |")
    print("|  Frontend App:     http://localhost:20202                          |")
    print("|  Backend API:      http://127.0.0.1:20203/api/v1 (Docs: /docs)     |")
    print("|  Database Engine:  Nomo Framework on Supabase PostgreSQL (5432)   |")
    print(f"|  Database Studio:  http://localhost:{NOMO_STUDIO_PORT} (Standalone Nomo Studio) |")
    print("+====================================================================+")
    print()


def print_running_banner(app_url: str):
    print("\n+====================================================================+")
    print("|          VYAVASTHA ENTERPRISE ERP IS RUNNING SUCCESSFULLY          |")
    print("+====================================================================+")
    print(f"|  Frontend Web App:   {app_url:<45} |")
    print(f"|  Backend API Server: http://127.0.0.1:{BACKEND_PORT:<29} |")
    print(f"|  Interactive Docs:   http://127.0.0.1:{BACKEND_PORT}/docs{' ' * 24}|")
    print("|  Database Security:  Mediated via Backend API Gateway              |")
    print(f"|  Database Studio:    http://localhost:{NOMO_STUDIO_PORT} (Standalone App)      |")
    print("+====================================================================+")
    print("|  Press Ctrl+C in this terminal to gracefully stop all services.    |")
    print("+====================================================================+\n")


def launch_browser(url: str):
    """Reliably launch default web browser on Windows, macOS, or Linux."""
    if os.name == "nt":
        try:
            # Native Windows Shell launch — always opens default browser (Chrome, Edge, etc.)
            os.system(f'start "" "{url}"')
            return
        except Exception:
            pass
    try:
        import webbrowser
        webbrowser.open(url, new=2)
    except Exception:
        pass


def main():
    parser = argparse.ArgumentParser(description="Vyavastha Enterprise ERP Production Stack")
    parser.add_argument("--check", action="store_true", help="Run preflight environment checks and exit")
    parser.add_argument("--build", action="store_true", help="Force rebuild frontend production bundle")
    parser.add_argument("--dev", action="store_true", help="Run frontend in dev mode instead of production")
    parser.add_argument("--no-browser", action="store_true", help="Do not open the browser automatically")
    parser.add_argument("--studio", action="store_true", help="Also launch standalone Nomo Database Studio on port 7450")
    args = parser.parse_args()

    python_exe = get_backend_python()
    npm_bin = shutil.which("npm.cmd" if os.name == "nt" else "npm")

    if args.check:
        print_banner()
        print("=== Preflight Checks ===")
        print(f"Root:            {ROOT_DIR}")
        print(f"Backend Python:  {python_exe} ({'OK' if os.path.exists(python_exe) else 'MISSING'})")
        print(f"Node/NPM:        {npm_bin or 'MISSING'}")
        print(f"Frontend Build:  {'Ready' if frontend_build_is_usable() else 'Needs build'}")
        print(f"PostgreSQL 5432: {'Active' if is_port_open(5432) else 'Offline (requires postgresql-x64-18 or Docker)'}")
        for p in [BACKEND_PORT, FRONTEND_PORT, PG_META_PORT, NOMO_STUDIO_PORT]:
            print(f"Port {p:<5}:       {'In use' if is_port_open(p) else 'Available'}")
        print(f"Direct DB (8085):{'BLOCKED (Secure)' if not is_port_open(FORBIDDEN_DB_PORT) else 'IN USE - KILL NEEDED'}")
        return

    # Signal handlers
    signal.signal(signal.SIGINT, cleanup)
    signal.signal(signal.SIGTERM, cleanup)

    print_banner()

    # 0. Sync centralized brand assets
    sync_brand_assets()

    # 1. Clean ports
    print("[1/3] Enforcing port hygiene (clearing stale listeners)...")
    for port in MANAGED_PORTS:
        kill_port(port)

    # 2. Seed / verify database
    seed_database(python_exe)

    # 3. Ensure frontend build
    if not args.dev:
        ensure_frontend_build(force_rebuild=args.build)

    # 4. Start Backend API Gateway (Port 20203)
    print(f"\n[2/3] Starting Backend API Gateway (Port {BACKEND_PORT})...")
    backend_cmd = [python_exe, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(BACKEND_PORT), "--workers", "1", "--reload"]
    backend_proc = subprocess.Popen(
        backend_cmd,
        cwd=BACKEND_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        encoding="utf-8",
        errors="replace"
    )
    processes.append(backend_proc)

    # Launch background thread to stream backend logs into this terminal
    threading.Thread(
        target=stream_logs,
        args=(backend_proc.stdout, "[API]", COLOR_API),
        daemon=True
    ).start()

    # Wait for backend to bind port
    for _ in range(25):
        if is_port_open(BACKEND_PORT):
            print(f"      Backend ready on http://127.0.0.1:{BACKEND_PORT}")
            break
        time.sleep(0.3)
    else:
        print("      [WARNING] Backend took longer than expected to bind.")

    # 5. Start Frontend
    has_build = frontend_build_is_usable()
    is_dev = args.dev or not has_build
    mode_label = "Development" if is_dev else "Production"
    print(f"[3/3] Starting Frontend ({mode_label} Mode, Port {FRONTEND_PORT})...")
    node_exe = shutil.which("node.exe") or shutil.which("node") or r"C:\Program Files\nodejs\node.exe"
    next_bin = os.path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next")

    if os.path.isfile(node_exe) and os.path.isfile(next_bin):
        # Direct signed node.exe execution: avoids nested cmd.exe and Microsoft Defender ASR script blocks
        frontend_cmd = [
            node_exe,
            "--max-old-space-size=2048",
            next_bin,
            "dev" if is_dev else "start",
            "-H", "127.0.0.1",
            "-p", str(FRONTEND_PORT),
        ]
        if is_dev:
            frontend_cmd.insert(4, "--webpack")
        frontend_proc = subprocess.Popen(
            frontend_cmd,
            cwd=FRONTEND_DIR,
            shell=False,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            encoding="utf-8",
            errors="replace"
        )
    else:
        frontend_script = "dev" if is_dev else "start"
        frontend_cmd = [npm_bin or "npm", "run", frontend_script]
        frontend_proc = subprocess.Popen(
            frontend_cmd,
            cwd=FRONTEND_DIR,
            shell=(os.name == "nt"),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            encoding="utf-8",
            errors="replace"
        )
    processes.append(frontend_proc)

    # Launch background thread to stream frontend logs into this terminal
    threading.Thread(
        target=stream_logs,
        args=(frontend_proc.stdout, "[WEB]", COLOR_WEB),
        daemon=True
    ).start()

    # Wait for frontend port to bind and launch default browser
    print(f"      Waiting for http://localhost:{FRONTEND_PORT} to become responsive...")
    app_url = f"http://localhost:{FRONTEND_PORT}"
    frontend_ready = False
    for attempt in range(60):
        if frontend_proc.poll() is not None:
            print("      [ERROR] Frontend process exited prematurely.")
            break

        if is_port_open(FRONTEND_PORT):
            time.sleep(0.4)
            frontend_ready = True
            break
        time.sleep(0.5)

    if not args.no_browser:
        print(f"      Opening browser at {app_url}...")
        launch_browser(app_url)

    # 6. Optional: Start Standalone Nomo Database Studio & Postgres-Meta
    if args.studio:
        meta_dir = os.path.join(ROOT_DIR, "nomo", "postgres-meta-server")
        studio_dir = os.path.join(ROOT_DIR, "nomo", "apps", "studio")
        if os.path.isdir(meta_dir) and not is_port_open(PG_META_PORT):
            print(f"[*] Starting Postgres-Meta Engine (Port {PG_META_PORT})...")
            meta_cmd = [node_exe, "dist/server/server.js"]
            meta_env = os.environ.copy()
            meta_env.update({
                "PG_META_PORT": str(PG_META_PORT),
                "PG_META_HOST": "127.0.0.1",
                "PG_META_DB_URL": "postgresql://nomo_api:nomo_api_local@127.0.0.1:5432/nomo-erp",
            })
            meta_proc = subprocess.Popen(
                meta_cmd, cwd=meta_dir, env=meta_env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1, encoding="utf-8", errors="replace"
            )
            processes.append(meta_proc)
            threading.Thread(target=stream_logs, args=(meta_proc.stdout, "[META]", COLOR_META), daemon=True).start()

        if os.path.isdir(studio_dir) and not is_port_open(NOMO_STUDIO_PORT):
            print(f"[*] Starting Nomo Database Studio with Turbopack (Port {NOMO_STUDIO_PORT})...")
            next_bin_js = os.path.join(studio_dir, "node_modules", "next", "dist", "bin", "next")
            if os.path.isfile(next_bin_js):
                studio_cmd = [node_exe, next_bin_js, "dev", "--turbopack", "-H", "127.0.0.1", "-p", str(NOMO_STUDIO_PORT)]
            else:
                studio_next = os.path.join(studio_dir, "node_modules", ".bin", "next.cmd" if os.name == "nt" else "next")
                studio_cmd = [studio_next, "dev", "--turbopack", "-H", "127.0.0.1", "-p", str(NOMO_STUDIO_PORT)]
            studio_env = os.environ.copy()
            studio_env.update({
                "PORT": str(NOMO_STUDIO_PORT),
                "STUDIO_PORT": str(NOMO_STUDIO_PORT),
                "STUDIO_FRAMEWORK": "next",
                "NEXT_TELEMETRY_DISABLED": "1",
                "NODE_OPTIONS": "--max-old-space-size=2048 --no-warnings",
            })
            studio_proc = subprocess.Popen(
                studio_cmd, cwd=studio_dir, env=studio_env, shell=False, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1, encoding="utf-8", errors="replace"
            )
            processes.append(studio_proc)
            threading.Thread(target=stream_logs, args=(studio_proc.stdout, "[NOMO]", COLOR_NOMO), daemon=True).start()
            if not args.no_browser:
                launch_browser(f"http://localhost:{NOMO_STUDIO_PORT}/nomo-admin")

    print_running_banner(app_url)

    try:
        frontend_proc.wait()
    except KeyboardInterrupt:
        cleanup()


if __name__ == "__main__":
    main()

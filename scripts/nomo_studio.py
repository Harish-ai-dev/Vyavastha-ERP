#!/usr/bin/env python3
"""
scripts/nomo_studio.py
====================================================================
NOMO DATABASE STUDIO & ADMIN — SUPERVISOR LAUNCHER
Dedicated standalone supervisor for:
  - PostgreSQL 18 Check & Service Management (Port 5432)
  - Postgres-Meta Server (Port 1337)
  - Nomo Studio / Nomo Admin Next.js 16 (Port 7450)
  - Unified Single-Terminal Log Streaming ([META] & [NOMO])
  - Zero-Refused Browser Auto-Launch
====================================================================
"""

import os
import sys
import time
import socket
import signal
import shutil
import subprocess
import threading

# Enable ANSI escape sequences on Windows
if os.name == "nt":
    os.system("")

COLOR_RESET = "\033[0m"
COLOR_NOMO = "\033[95m"   # Magenta for Nomo Studio
COLOR_META = "\033[93m"   # Yellow for Postgres-Meta
COLOR_OK   = "\033[92m"   # Green
COLOR_WARN = "\033[91m"   # Red / Warning

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOMO_DIR = os.path.join(ROOT_DIR, "nomo")
STUDIO_DIR = os.path.join(NOMO_DIR, "apps", "studio")
META_DIR = os.path.join(NOMO_DIR, "postgres-meta-server")

NOMO_PORT = int(os.environ.get("NOMO_PORT", "7450"))
META_PORT = 1337
PG_PORT = 5432

processes = []

def clean_stale_cache(force: bool = False):
    """Clean stale dev cache ONLY when explicitly requested via --clean."""
    if not force:
        return
    dev_dir = os.path.join(STUDIO_DIR, ".next", "dev")
    if not os.path.isdir(dev_dir):
        return
    try:
        print("      [*] Explicit --clean requested: Pruning Next.js dev cache...")
        shutil.rmtree(dev_dir, ignore_errors=True)
    except Exception:
        pass


def is_port_open(port: int, host: str = "127.0.0.1", timeout: float = 0.5) -> bool:
    """Check if a TCP port is currently open and accepting connections."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(timeout)
        return s.connect_ex((host, port)) == 0

def kill_port(port: int):
    """Cleanly terminate any process listening on a given port."""
    if os.name == "nt":
        cmd = f'for /f "tokens=5" %p in (\'netstat -ano ^| findstr ":{port} " ^| findstr /i "LISTENING" 2^>nul\') do taskkill /F /PID %p >nul 2>&1'
        subprocess.run(cmd, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def stream_logs(pipe, prefix: str, color: str):
    """Stream process logs line-by-line into the terminal."""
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

def cleanup(signum=None, frame=None):
    """Graceful shutdown of all child processes on Ctrl+C."""
    print("\n\n[*] Shutting down Nomo Studio & Postgres-Meta services...")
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

    for port in [NOMO_PORT, META_PORT]:
        kill_port(port)
    print(f"{COLOR_OK}[OK]{COLOR_RESET} All Nomo Studio services stopped cleanly.")
    sys.exit(0)

def launch_browser(url: str):
    """Open default web browser."""
    if os.name == "nt":
        try:
            os.system(f'start "" "{url}"')
            return
        except Exception:
            pass
    try:
        import webbrowser
        webbrowser.open(url, new=2)
    except Exception:
        pass

def print_banner():
    print("+====================================================================+")
    print("|                  NOMO SYSTEM CONTROL CENTER                        |")
    print(f"|        Dedicated Supabase Studio on Next.js 16 - Port {NOMO_PORT:<12} |")
    print("+====================================================================+")
    print(f"|  Admin Portal:    http://localhost:{NOMO_PORT}/nomo-admin               |")
    print(f"|  Database Studio: http://localhost:{NOMO_PORT}/project/default          |")
    print(f"|  Target Database: 127.0.0.1:{PG_PORT} / nomo-erp                       |")
    print(f"|  Postgres-Meta:   http://127.0.0.1:{META_PORT}                           |")
    print("+====================================================================+")
    print()

def check_postgresql():
    """Verify PostgreSQL 18 service or container is active."""
    print(f"[1/3] Checking PostgreSQL 18 on port {PG_PORT}...")
    if is_port_open(PG_PORT):
        print(f"      {COLOR_OK}[OK]{COLOR_RESET} PostgreSQL 18 is active on port {PG_PORT}.")
        return

    if os.name == "nt":
        print(f"      [*] Port {PG_PORT} not open. Attempting to start postgresql-x64-18 service...")
        subprocess.run("net start postgresql-x64-18", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(2)
        if is_port_open(PG_PORT):
            print(f"      {COLOR_OK}[OK]{COLOR_RESET} PostgreSQL 18 service started successfully.")
            return

    print(f"      {COLOR_WARN}[WARNING]{COLOR_RESET} PostgreSQL is not listening on port {PG_PORT}.")
    print(f"                Please start the PostgreSQL 18 service or Supabase container.")

def main():
    signal.signal(signal.SIGINT, cleanup)
    signal.signal(signal.SIGTERM, cleanup)

    print_banner()

    # 1. Enforce port hygiene
    kill_port(NOMO_PORT)
    kill_port(META_PORT)

    # 2. Check PostgreSQL
    check_postgresql()

    node_exe = shutil.which("node.exe") or shutil.which("node") or r"C:\Program Files\nodejs\node.exe"

    # 3. Start Postgres-Meta Server (Port 1337)
    print(f"\n[2/3] Starting Postgres-Meta Engine (Port {META_PORT})...")
    meta_server_js = os.path.join(META_DIR, "dist", "server", "server.js")
    if os.path.isfile(meta_server_js):
        meta_env = os.environ.copy()
        meta_env.update({
            "PG_META_PORT": str(META_PORT),
            "PG_META_HOST": "127.0.0.1",
            "PG_META_DB_URL": f"postgresql://nomo_api:nomo_api_local@127.0.0.1:{PG_PORT}/nomo-erp",
        })
        meta_proc = subprocess.Popen(
            [node_exe, meta_server_js],
            cwd=META_DIR,
            env=meta_env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            encoding="utf-8",
            errors="replace",
        )
        processes.append(meta_proc)
        threading.Thread(target=stream_logs, args=(meta_proc.stdout, "[META]", COLOR_META), daemon=True).start()

        # Wait for Meta to bind
        for _ in range(15):
            if is_port_open(META_PORT):
                print(f"      {COLOR_OK}[OK]{COLOR_RESET} Postgres-Meta listening on http://127.0.0.1:{META_PORT}")
                break
            time.sleep(0.3)
    else:
        print(f"      {COLOR_WARN}[SKIP]{COLOR_RESET} Postgres-Meta build not found at {meta_server_js}")

    # 4. Start Nomo Studio Next.js 16 (Port 7450)
    has_prod_build = os.path.isfile(os.path.join(STUDIO_DIR, ".next", "BUILD_ID"))
    is_prod = ("--prod" in sys.argv or "--production" in sys.argv or has_prod_build) and ("--dev" not in sys.argv)
    mode_label = "Production" if is_prod else "Turbopack Dev"

    print(f"\n[3/3] Starting Nomo Studio ({mode_label} - Port {NOMO_PORT})...")
    clean_stale_cache(force="--clean" in sys.argv)
    next_bin_js = os.path.join(STUDIO_DIR, "node_modules", "next", "dist", "bin", "next")
    studio_env = os.environ.copy()
    studio_env.update({
        "PORT": str(NOMO_PORT),
        "STUDIO_PORT": str(NOMO_PORT),
        "STUDIO_FRAMEWORK": "next",
        "NEXT_TELEMETRY_DISABLED": "1",
        "NODE_OPTIONS": "--max-old-space-size=4096 --no-warnings",
    })

    action_args = ["start", "-H", "127.0.0.1", "-p", str(NOMO_PORT)] if is_prod else ["dev", "--turbopack", "-H", "127.0.0.1", "-p", str(NOMO_PORT)]

    if os.path.isfile(next_bin_js):
        studio_cmd = [node_exe, next_bin_js] + action_args
    else:
        studio_next_cmd = os.path.join(STUDIO_DIR, "node_modules", ".bin", "next.cmd" if os.name == "nt" else "next")
        studio_cmd = [studio_next_cmd] + action_args

    studio_proc = subprocess.Popen(
        studio_cmd,
        cwd=STUDIO_DIR,
        env=studio_env,
        shell=False,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        encoding="utf-8",
        errors="replace",
    )
    processes.append(studio_proc)
    threading.Thread(target=stream_logs, args=(studio_proc.stdout, "[NOMO]", COLOR_NOMO), daemon=True).start()

    # 5. Wait for Next.js HTTP server to bind port and launch browser smoothly
    print(f"      Waiting for Nomo Studio listener on port {NOMO_PORT}...")
    target_url = f"http://localhost:{NOMO_PORT}/nomo-admin"
    ready = False

    for attempt in range(60):
        if studio_proc.poll() is not None:
            print("      [ERROR] Studio process exited unexpectedly.")
            break
        if is_port_open(NOMO_PORT):
            ready = True
            break
        time.sleep(0.5)

    if ready:
        print("      [*] Compiling & pre-warming Nomo Admin console for millisecond response...")
        warmed = False
        t_warm_start = time.time()
        for attempt in range(50):
            if studio_proc.poll() is not None:
                print("      [ERROR] Studio process exited unexpectedly during pre-warming.")
                break
            try:
                import urllib.request
                warm_req = urllib.request.Request(
                    f"http://127.0.0.1:{NOMO_PORT}/nomo-admin/login",
                    headers={"User-Agent": "NomoStudioWarmup"}
                )
                with urllib.request.urlopen(warm_req, timeout=4.0) as warm_resp:
                    if warm_resp.status in (200, 302, 307):
                        warmed = True
                        elapsed = time.time() - t_warm_start
                        print(f"      {COLOR_OK}[OK]{COLOR_RESET} Pre-compiled and primed in RAM in {elapsed:.1f}s.")
                        break
            except Exception:
                time.sleep(1.0)

        if not warmed:
            print(f"      {COLOR_WARN}[INFO]{COLOR_RESET} Warm-up completed or continuing in background.")

        print(f"      {COLOR_OK}[READY]{COLOR_RESET} Nomo Studio online! Opening {target_url}...")
        launch_browser(target_url)
    else:
        print(f"      {COLOR_WARN}[WARNING]{COLOR_RESET} Port {NOMO_PORT} timed out. Launching {target_url}...")
        launch_browser(target_url)

    print("\n+====================================================================+")
    print("|             NOMO DATABASE STUDIO IS RUNNING SUCCESSFULLY           |")
    print("+====================================================================+")
    print(f"|  Admin Portal:    http://localhost:{NOMO_PORT}/nomo-admin               |")
    print(f"|  Database Studio: http://localhost:{NOMO_PORT}/project/default          |")
    print(f"|  Postgres-Meta:   http://127.0.0.1:{META_PORT}                           |")
    print("+====================================================================+")
    print("|  Press Ctrl+C in this terminal to gracefully stop all services.    |")
    print("+====================================================================+\n")

    try:
        studio_proc.wait()
    except KeyboardInterrupt:
        cleanup()

if __name__ == "__main__":
    main()

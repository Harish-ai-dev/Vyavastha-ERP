#!/usr/bin/env python3
"""
scripts/open_browser_when_ready.py

Auto-browser launcher that waits until the target TCP port is
actively listening before opening the browser.
Prevents ERR_CONNECTION_REFUSED on Windows startup.
"""

import sys
import time
import socket
import webbrowser
from urllib.parse import urlparse

def main():
    target_url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:20202"
    parsed = urlparse(target_url)
    port = parsed.port or 20202
    max_seconds = 90
    start_time = time.time()

    print(f"[Auto-Browser] Monitoring {target_url} (Port {port})...")

    def is_listening(host, p):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.settimeout(0.5)
                return s.connect_ex((host, p)) == 0
        except Exception:
            return False

    while time.time() - start_time < max_seconds:
        if is_listening("127.0.0.1", port) or is_listening("localhost", port):
            time.sleep(0.8)
            print(f"[Auto-Browser] Application ready! Opening browser: {target_url}")
            webbrowser.open(target_url)
            sys.exit(0)

        time.sleep(0.5)

    print(f"[Auto-Browser] Port {port} did not respond within {max_seconds}s. Aborting.")
    sys.exit(1)

if __name__ == "__main__":
    main()

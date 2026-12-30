"""Lightweight HTTP server wrapper for api/index.py when self-hosting with Docker."""

import os
import signal
import sys
import threading
from http.server import ThreadingHTTPServer

from api.index import handler


def main() -> None:
    host = os.environ.get("API_HOST") or os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("API_PORT", "3101"))
    server = ThreadingHTTPServer((host, port), handler)

    def _shutdown(signum, _frame) -> None:
        print(f"Received signal {signum}, shutting down API server...", flush=True)
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, _shutdown)
    signal.signal(signal.SIGINT, _shutdown)

    print(f"adult-swim-guide API listening on http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    finally:
        server.server_close()
        sys.exit(0)


if __name__ == "__main__":
    main()

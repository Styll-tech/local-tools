#!/usr/bin/env python3
"""Local static HTTP server for LocalTools."""

from __future__ import annotations

import http.server
import os
import pathlib
import socketserver
import urllib.parse

ROOT_DIR = pathlib.Path(__file__).resolve().parent
BLOCKED_PATHS = {"/.env", "/server.py"}


class LocalToolsHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".xml": "application/xml; charset=utf-8",
        ".txt": "text/plain; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def do_GET(self) -> None:
        clean_path = urllib.parse.urlsplit(self.path).path
        if clean_path in BLOCKED_PATHS or clean_path.startswith("/.git"):
            self.send_error(404, "Not found")
            return
        super().do_GET()


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main() -> None:
    host = os.environ.get("HOST", "127.0.0.1").strip() or "127.0.0.1"
    port = int(os.environ.get("PORT", "8080") or "8080")

    server = ThreadingHTTPServer((host, port), LocalToolsHandler)
    print(f"LocalTools server running at http://{host}:{port}")
    print("Press Ctrl+C to stop.")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down LocalTools server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

"""Run the Go2 lesson on loopback. Only verified in-memory public assets are served."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from socketserver import TCPServer
from urllib.parse import urlsplit

if __package__:
    from .check import checked_files, study
else:
    from check import checked_files, study

TYPES = {
    "html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8",
    "js": "text/javascript; charset=utf-8", "wasm": "application/wasm",
    "svg": "image/svg+xml", "json": "application/json", "csv": "text/csv; charset=utf-8",
    "md": "text/plain; charset=utf-8", "txt": "text/plain; charset=utf-8",
    "ipynb": "application/x-ipynb+json",
}


class WorkshopServer(ThreadingHTTPServer):
    # A browser requests many modules, models and tables at once.
    request_queue_size = 128

    def server_bind(self):
        # HTTPServer asks the resolver for a hostname here. The offline
        # workshop uses its numeric loopback address, including for port 0.
        TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]

    def finish_request(self, request, client_address):
        try:
            super().finish_request(request, client_address)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            # Changing pages can cancel a large model or WebAssembly download.
            # This request is over. Other clients can still use the workshop.
            return


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8740)
    args = parser.parse_args()
    files = checked_files()
    study(files)
    allowed = {k: v for k, v in files.items() if k.startswith(
        ("classroom/", "vendor/", "explore/", "robots/", "ui/")) or k in ("LICENSE", "NOTICE.md")}

    class Page(BaseHTTPRequestHandler):
        def do_GET(self):
            self.reply(True)

        def do_HEAD(self):
            self.reply(False)

        def reply(self, include_body):
            path = urlsplit(self.path).path
            if path in ("/", "/classroom"):
                self.send_response(302)
                self.send_header("Location", "/classroom/")
                self.end_headers()
                return
            name = "classroom/index.html" if path == "/classroom/" else path[1:]
            content = allowed.get(name)
            if content is None:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", TYPES.get(name.split(".")[-1], "application/octet-stream"))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            if include_body:
                self.wfile.write(content)

        def log_message(self, *args):
            pass

    with WorkshopServer(("127.0.0.1", args.port), Page) as server:
        print("http://127.0.0.1:" + str(server.server_port) + "/classroom/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()

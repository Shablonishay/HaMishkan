"""Local preview server for the site (port 8766), like `python -m http.server`,
but it tells the browser not to keep copies, so a reload always shows the latest
index.html, style.css and script.js.

Usage: python tools/serve.py [port]
"""
import functools
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
    handler = functools.partial(NoCache, directory=ROOT)
    http.server.ThreadingHTTPServer(('', port), handler).serve_forever()

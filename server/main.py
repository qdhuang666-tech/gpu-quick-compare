import argparse
import csv
import json
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen

from .catalog import merge, parse_upload, read_catalog, write_catalog

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data' / 'gpus.json'
STATIC = {'/index.html': 'text/html', '/app.js': 'text/javascript', '/style.css': 'text/css',
          '/assets/npu.svg': 'image/svg+xml', '/assets/gpu.svg': 'image/svg+xml', '/template.csv': 'text/csv'}


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, obj, mime='application/json'):
        body = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host') != self.server.host:
            return self.respond(403, {})
        path = '/index.html' if self.path == '/' else self.path
        try:
            if path in STATIC:
                return self.respond(200, (ROOT / 'web' / path[1:]).read_bytes(), STATIC[path])
            if path == '/api/gpus':
                with self.server.lock:
                    rows, version = read_catalog(self.server.data)
                return self.respond(200, dict(cards=rows, version=version))
            if path == '/api/health':
                return self.respond(200, 'GPU Atlas')
            self.respond(404, {})
        except (OSError, ValueError, OverflowError) as exc:
            self.respond(500, dict(error=f'读取文件失败，{exc}'))

    def do_POST(self):
        if (self.path != '/api/gpus' or self.headers.get('Host') != self.server.host
                or self.headers.get('Origin') != 'http://' + self.server.host
                or self.headers.get_content_type() != 'application/json'):
            return self.respond(403, dict(error='仅允许本机页面提交'))
        try:
            length = int(self.headers.get('Content-Length', 0))
            if not 0 < length <= 16 * 1024 * 1024:
                raise ValueError('请求为空或超过 16 MB')
            req = json.loads(self.rfile.read(length))
            if not isinstance(req, dict) or req.get('mode') not in ('preview', 'import', 'create', 'edit'):
                raise ValueError('操作无效')
            mode = req['mode']
            incoming = (parse_upload(req['text'], req['format']) if mode in ('preview', 'import')
                        else [req['card']])
            with self.server.lock:
                rows, version = read_catalog(self.server.data)
                if req.get('version') != version:
                    return self.respond(409, dict(error='数据文件已变化，请刷新后重新操作'))
                updated, added, changed, key = merge(rows, incoming, mode)
                result = dict(added=added, changed=changed, id=key)
                if mode != 'preview':
                    if added or changed:
                        write_catalog(self.server.data, updated)
                    rows, version = read_catalog(self.server.data)
                    result.update(cards=rows, version=version)
            self.respond(200, result)
        except (ValueError, KeyError, AttributeError, TypeError, csv.Error, OverflowError) as exc:
            self.respond(400, dict(error=str(exc)))
        except OSError as exc:
            self.respond(500, dict(error=f'文件操作失败，{exc}'))


def create_server(port=17865, data=DATA):
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.host = f'127.0.0.1:{server.server_port}'
    server.data = data
    server.lock = threading.Lock()
    return server


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--open', action='store_true')
    args = parser.parse_args()
    url = 'http://127.0.0.1:17865/'
    try:
        server = create_server()
    except OSError:
        if args.open and json.load(urlopen(url + 'api/health', timeout=2)) == 'GPU Atlas':
            webbrowser.open(url)
            return
        raise
    with server:
        print('GPU Atlas', url, '  Ctrl+C 停止服务', flush=True)
        if args.open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()

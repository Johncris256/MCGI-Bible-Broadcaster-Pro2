#!/usr/bin/env python3
"""Safely install the missing WebSocketServer bootstrap in server.js."""
from __future__ import annotations

import datetime
import pathlib
import shutil
import subprocess
import sys

MARKER = "// BBL_WEBSOCKET_SERVER_BOOTSTRAP_V1"
ANCHOR = "function startServer(port = Number(PORT), host = process.env.HOST || '0.0.0.0') {"
INSERT = '''// BBL_WEBSOCKET_SERVER_BOOTSTRAP_V1
// The pilot relay hook above patches WebSocketServer.prototype, but a real
// WebSocketServer must also be attached to this HTTP server to accept upgrades.
let __bblWebSocketServer = null;
try {
  const __bblWsModule = require('ws');
  const __bblWebSocketServerClass = __bblWsModule.Server || __bblWsModule.WebSocketServer;
  if (!__bblWebSocketServerClass) {
    throw new Error('The installed "ws" package does not expose WebSocketServer.');
  }
  __bblWebSocketServer = new __bblWebSocketServerClass({ server });
  global.__bblWebSocketServer = __bblWebSocketServer;
  console.log('✓ Bible Broadcast WebSocket server ready');
} catch (error) {
  console.error('⚠ Bible Broadcast WebSocket server could not start:', error && error.message ? error.message : error);
  // Keep HTTP and the existing /api/pilots polling fallback available.
}

'''


def main() -> int:
    if len(sys.argv) != 2:
        print('Usage: python3 patcher.py /path/to/server.js', file=sys.stderr)
        return 2

    target = pathlib.Path(sys.argv[1]).expanduser().resolve()
    if not target.is_file():
        print(f'[ERROR] server.js not found: {target}', file=sys.stderr)
        return 2

    try:
        original = target.read_text(encoding='utf-8')
    except Exception as exc:
        print(f'[ERROR] Could not read {target}: {exc}', file=sys.stderr)
        return 2

    if MARKER in original:
        print('[OK] WebSocket bootstrap is already installed. No files changed.')
        return 0

    anchor_count = original.count(ANCHOR)
    if anchor_count != 1:
        print(f'[ERROR] Expected exactly 1 insertion anchor, found {anchor_count}. No files changed.', file=sys.stderr)
        return 3

    patched = original.replace(ANCHOR, INSERT + ANCHOR, 1)
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    backup = target.with_name(target.name + f'.bak.websocket-bootstrap.{stamp}')

    try:
        shutil.copy2(target, backup)
        target.write_text(patched, encoding='utf-8')
    except Exception as exc:
        try:
            if backup.exists():
                shutil.copy2(backup, target)
        except Exception:
            pass
        print(f'[ERROR] Could not write patch: {exc}. Original restored when possible.', file=sys.stderr)
        return 4

    node = shutil.which('node')
    if node:
        check = subprocess.run([node, '--check', str(target)], text=True, capture_output=True)
        if check.returncode != 0:
            shutil.copy2(backup, target)
            print('[ERROR] node --check failed. Original server.js restored.', file=sys.stderr)
            if check.stderr:
                print(check.stderr.rstrip(), file=sys.stderr)
            return 5
        print('[OK] node --check passed.')
    else:
        print('[WARN] Node.js was not found in PATH; syntax check skipped.')

    if MARKER not in target.read_text(encoding='utf-8'):
        shutil.copy2(backup, target)
        print('[ERROR] Post-install marker verification failed. Original restored.', file=sys.stderr)
        return 6

    print('[SUCCESS] WebSocketServer bootstrap installed.')
    print(f'[BACKUP] {backup}')
    print('[NEXT] Restart the local Bible Broadcaster server, then confirm the startup log says:')
    print('       ✓ Bible Broadcast WebSocket server ready')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

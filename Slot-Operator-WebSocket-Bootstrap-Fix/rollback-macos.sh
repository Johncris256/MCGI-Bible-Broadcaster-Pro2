#!/usr/bin/env bash
set -euo pipefail
TARGET_DIR="${1:-$PWD}"
TARGET_FILE="$TARGET_DIR/server.js"
BACKUP="${2:-}"

if [[ ! -f "$TARGET_FILE" ]]; then
  echo "[ERROR] Cannot find server.js at: $TARGET_FILE" >&2
  exit 2
fi

if [[ -z "$BACKUP" ]]; then
  BACKUP="$(ls -1t "$TARGET_FILE".bak.websocket-bootstrap.* 2>/dev/null | head -n 1 || true)"
fi

if [[ -z "$BACKUP" || ! -f "$BACKUP" ]]; then
  echo "[ERROR] No WebSocket bootstrap backup found." >&2
  echo "Usage: bash rollback-macos.sh /path/to/project /path/to/server.js.bak.websocket-bootstrap.TIMESTAMP" >&2
  exit 3
fi

cp -p "$BACKUP" "$TARGET_FILE"
echo "[SUCCESS] Restored server.js from: $BACKUP"
if command -v node >/dev/null 2>&1; then
  node --check "$TARGET_FILE"
  echo "[OK] node --check passed."
fi

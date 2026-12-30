#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${1:-$PWD}"
TARGET_FILE="$TARGET_DIR/server.js"

if [[ ! -f "$TARGET_FILE" ]]; then
  echo "[ERROR] Cannot find server.js at: $TARGET_FILE" >&2
  echo "Usage: bash install-macos.sh /path/to/MCGI-Bible-Broadcaster-Pro3" >&2
  exit 2
fi

python3 "$SCRIPT_DIR/patcher.py" "$TARGET_FILE"

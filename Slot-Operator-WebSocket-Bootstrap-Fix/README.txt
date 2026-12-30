SLOT OPERATOR — MISSING WEBSOCKET SERVER BOOTSTRAP FIX

Root cause found in the uploaded server.js:
- It imports and patches the ws WebSocketServer prototype.
- It defines the PILOT_LOCK_STATE relay and /api/pilots recovery queue.
- But it never creates a WebSocketServer attached to the HTTP server.
- As a result, the browser WebSocket connections have no server-side upgrade
  listener, so the Main Operator can fall back to its 600 ms /api/pilots poll.

WHAT THIS PATCH DOES
- Creates `new WebSocketServer({ server })` after the HTTP server is defined.
- Reuses the existing message/relay hook; it does not replace navigation logic.
- Leaves the 600 ms HTTP poll in place as a reconnect/recovery fallback.
- Does not change operator.js, slotoperator.html, Output rendering, or data.

INSTALL (LOCAL TEST ONLY)
1. Stop the local Bible Broadcaster server.
2. Unzip this folder.
3. In Terminal, run:
   bash "/path/to/Slot-Operator-WebSocket-Bootstrap-Fix/install-macos.sh" "/path/to/MCGI-Bible-Broadcaster-Pro3"
4. Restart the local server.
5. Look for this startup message:
   ✓ Bible Broadcast WebSocket server ready
6. Open Main Operator and Slot Operator. In the Main Operator console, confirm:
   ✓ Operator connected to WebSocket Server
7. Test Slot Operator Next/Back and confirm the Main Operator/Output reacts
   immediately. Keep the HTTP polling fallback enabled.

ROLLBACK
Run:
   bash "/path/to/Slot-Operator-WebSocket-Bootstrap-Fix/rollback-macos.sh" "/path/to/MCGI-Bible-Broadcaster-Pro3"

The installer creates a timestamped backup before writing. If the expected
source anchor is not found exactly once, it makes no changes. If node --check
fails after patching, it restores the original server.js automatically.

LOCAL ONLY
This patch changes only the local server.js passed to the installer. It does
not push to GitHub and does not deploy to Render.

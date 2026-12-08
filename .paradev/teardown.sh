#!/usr/bin/env bash
# Paradev workspace teardown: runs when a workspace is deleted.
#   1. Stops dev servers from this workspace still listening on its reserved ports.
#   2. Releases the port block that setup.sh reserved.
set -euo pipefail
. "$(dirname "$0")/lib.sh"

WS="$(workspace_path)"

if ! base="$(allocated_base "$WS")"; then
  log "No reserved ports for this workspace; nothing to clean up."
  exit 0
fi

if command -v lsof >/dev/null 2>&1; then
  p="$base"
  while [ "$p" -lt $((base + PORT_BLOCK_SIZE)) ]; do
    for pid in $(lsof -t -nP -iTCP:"$p" -sTCP:LISTEN 2>/dev/null || true); do
      # Only stop processes started from inside this workspace.
      cwd="$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -1)"
      case "$cwd" in
        "$WS" | "$WS"/*)
          log "Stopping process $pid on port $p"
          kill -TERM "$pid" 2>/dev/null || true
          ;;
      esac
    done
    p=$((p + 1))
  done
fi

release_block "$WS" >/dev/null || true
log "Released ports $base-$((base + PORT_BLOCK_SIZE - 1))."

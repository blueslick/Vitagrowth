#!/usr/bin/env bash
# Shared helpers for the Paradev setup / run / teardown scripts.
# Sourced, not executed. Written for bash 3.2 (macOS default).

# ---- Per-workspace port blocks ------------------------------------------------
# Each workspace reserves a block of PORT_BLOCK_SIZE consecutive ports, starting at
# PORT_RANGE_START, so dev servers in parallel workspaces never collide.
# Reservations live in a shared directory (one sub-directory per block, holding
# the owning workspace path) and are released by teardown.sh.
PORT_RANGE_START="${PARADEV_PORT_RANGE_START:-20000}"
PORT_BLOCK_SIZE="${PARADEV_PORT_BLOCK_SIZE:-10}"
PORT_BLOCK_COUNT="${PARADEV_PORT_BLOCK_COUNT:-400}"
PORT_ALLOC_DIR="${PARADEV_PORT_ALLOC_DIR:-$HOME/.paradev/port-allocations}"

log() { printf '[paradev] %s\n' "$*"; }
warn() { printf '[paradev] WARNING: %s\n' "$*" >&2; }

# Absolute, symlink-resolved path of the current workspace.
workspace_path() {
  local p="${SUPERSET_WORKSPACE_PATH:-${PARADEV_WORKSPACE_PATH:-}}"
  [ -n "$p" ] || p="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
  (cd "$p" && pwd -P)
}

# Absolute path of the main checkout (where untracked files like .env live).
root_path() {
  local p="${SUPERSET_ROOT_PATH:-${PARADEV_ROOT_PATH:-}}"
  [ -n "$p" ] || p="$(git worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p')"
  [ -n "$p" ] && [ -d "$p" ] && (cd "$p" && pwd -P)
}

# True if something is listening on 127.0.0.1:$1.
port_in_use() {
  if command -v lsof >/dev/null 2>&1 &&
    lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; then
    return 0
  fi
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

_alloc_lock() {
  local n=0
  mkdir -p "$PORT_ALLOC_DIR"
  until mkdir "$PORT_ALLOC_DIR/.lock" 2>/dev/null; do
    n=$((n + 1))
    # Break a lock left behind by a killed process after ~5s.
    if [ "$n" -ge 50 ]; then rm -rf "$PORT_ALLOC_DIR/.lock"; n=0; fi
    sleep 0.1
  done
}
_alloc_unlock() { rm -rf "$PORT_ALLOC_DIR/.lock"; }

# Print the base port reserved for workspace $1 (exit 1 if none).
allocated_base() {
  local d
  [ -d "$PORT_ALLOC_DIR" ] || return 1
  for d in "$PORT_ALLOC_DIR"/*/; do
    [ -f "${d}owner" ] || continue
    if [ "$(cat "${d}owner")" = "$1" ]; then
      d="${d%/}"
      echo "${d##*/}"
      return 0
    fi
  done
  return 1
}

# Print the base port for workspace $1, reserving a block if it has none yet.
# The first block tried is derived from the workspace path, so a workspace
# usually gets the same ports every time.
allocate_block() {
  local ws="$1" base i slot start dir owner
  _alloc_lock
  if base="$(allocated_base "$ws")"; then
    _alloc_unlock
    echo "$base"
    return 0
  fi
  start=$(($(printf '%s' "$ws" | cksum | cut -d' ' -f1) % PORT_BLOCK_COUNT))
  i=0
  while [ "$i" -lt "$PORT_BLOCK_COUNT" ]; do
    slot=$(((start + i) % PORT_BLOCK_COUNT))
    base=$((PORT_RANGE_START + slot * PORT_BLOCK_SIZE))
    dir="$PORT_ALLOC_DIR/$base"
    i=$((i + 1))
    if [ -d "$dir" ]; then
      owner="$(cat "$dir/owner" 2>/dev/null || true)"
      # Reclaim blocks whose workspace was deleted without running teardown.
      if [ -n "$owner" ] && [ ! -d "$owner" ]; then rm -rf "$dir"; else continue; fi
    fi
    port_in_use "$base" && continue # something unrelated already lives here
    mkdir "$dir" && printf '%s\n' "$ws" >"$dir/owner"
    _alloc_unlock
    echo "$base"
    return 0
  done
  _alloc_unlock
  return 1
}

# Release the block reserved for workspace $1 and print its base (exit 1 if none).
release_block() {
  local base
  _alloc_lock
  if base="$(allocated_base "$1")"; then
    rm -rf "${PORT_ALLOC_DIR:?}/$base"
    _alloc_unlock
    echo "$base"
    return 0
  fi
  _alloc_unlock
  return 1
}

# ---- Project detection --------------------------------------------------------

# Directories that may hold an app: the workspace root plus its direct,
# non-hidden subdirectories (covers frontend/ + backend/ style layouts).
candidate_dirs() {
  local d
  echo "$1"
  for d in "$1"/*/; do
    [ -d "$d" ] || continue
    d="${d%/}"
    case "${d##*/}" in
      node_modules | venv | dist | build | out | target | __pycache__) continue ;;
    esac
    echo "$d"
  done
}

# Node package manager for directory $1, judged by its lockfile.
node_pm() {
  if [ -f "$1/bun.lock" ] || [ -f "$1/bun.lockb" ]; then echo bun
  elif [ -f "$1/pnpm-lock.yaml" ]; then echo pnpm
  elif [ -f "$1/yarn.lock" ]; then echo yarn
  else echo npm
  fi
}

has_node_lockfile() {
  [ -f "$1/bun.lock" ] || [ -f "$1/bun.lockb" ] || [ -f "$1/pnpm-lock.yaml" ] ||
    [ -f "$1/yarn.lock" ] || [ -f "$1/package-lock.json" ]
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 && return 0
  warn "'$1' is required for $2 but is not installed."
  return 1
}

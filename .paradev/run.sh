#!/usr/bin/env bash
# Paradev Run button: starts the dev server(s) on ports reserved for this workspace.
#
# Detection order:
#   - workspace root with a runnable app -> run just that (monorepo root scripts win)
#   - otherwise every direct subdirectory with a runnable app (e.g. frontend/ + backend/)
# Every app gets PORT set to its own free port, and every app also sees
# PORT_<DIRNAME> for all apps (e.g. PORT_BACKEND) so they can reach each other.
#
# To run something else, override "run" in .paradev/config.local.json (gitignored).
set -euo pipefail
. "$(dirname "$0")/lib.sh"

WS="$(workspace_path)"
cd "$WS"

# Print the dev script ("name<TAB>body") from $1/package.json: dev, else start.
node_script() {
  local js='const p=require(process.argv[1]+"/package.json"),s=p.scripts||{};for(const k of ["dev","start"])if(s[k]){console.log(k+"\t"+s[k]);break}'
  if command -v node >/dev/null 2>&1; then node -e "$js" "$1"
  elif command -v bun >/dev/null 2>&1; then bun -e "$js" "$1"
  else
    local k body
    for k in dev start; do
      body="$(sed -nE "s/^[[:space:]]*\"$k\"[[:space:]]*:[[:space:]]*\"(.*)\",?[[:space:]]*$/\1/p" "$1/package.json" | head -1)"
      if [ -n "$body" ]; then printf '%s\t%s\n' "$k" "$body"; return; fi
    done
  fi
}

# Python interpreter command for directory $1.
python_cmd() {
  if [ -x "$1/.venv/bin/python" ]; then echo ".venv/bin/python"
  elif [ -f "$1/uv.lock" ]; then echo "uv run python"
  elif [ -f "$1/poetry.lock" ]; then echo "poetry run python"
  else echo "python3"
  fi
}

# Print the shell command that starts the app in $1 (using $PORT), or fail.
detect_cmd() {
  local dir="$1" line name body pm args py f mod var
  if [ -f "$dir/package.json" ]; then
    line="$(node_script "$dir")"
    if [ -n "$line" ]; then
      name="${line%%$'\t'*}"
      body="${line#*$'\t'}"
      pm="$(node_pm "$dir")"
      args=""
      # Frameworks that ignore the PORT env var need an explicit flag.
      case "$body" in
        *--port* | *" -p "*) ;;
        *vite* | *astro* | *"ng serve"* | *webpack*serve* | *webpack-dev-server*) args='--port $PORT' ;;
      esac
      if [ "$pm" = npm ]; then echo "npm run $name${args:+ -- $args}"
      else echo "$pm run $name${args:+ $args}"
      fi
      return 0
    fi
  fi

  py="$(python_cmd "$dir")"
  if [ -f "$dir/manage.py" ]; then
    echo "$py manage.py runserver 127.0.0.1:\$PORT"
    return 0
  fi
  for f in streamlit_app.py app.py main.py; do
    if [ -f "$dir/$f" ] && grep -q 'import streamlit' "$dir/$f"; then
      echo "$py -m streamlit run $f --server.port \$PORT"
      return 0
    fi
  done
  for f in main.py app.py server.py app/main.py src/main.py api/main.py; do
    [ -f "$dir/$f" ] || continue
    if grep -q 'FastAPI(' "$dir/$f"; then
      var="$(sed -nE 's/^([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*(:[^=]*)?=[[:space:]]*FastAPI\(.*/\1/p' "$dir/$f" | head -1)"
      mod="${f%.py}"
      mod="$(echo "$mod" | tr / .)"
      echo "$py -m uvicorn $mod:${var:-app} --reload --host 127.0.0.1 --port \$PORT"
      return 0
    fi
    if grep -q 'Flask(' "$dir/$f"; then
      echo "$py -m flask --app $f run --debug --port \$PORT"
      return 0
    fi
  done
  return 1
}

# ---- Collect apps --------------------------------------------------------------
DIRS=()
NAMES=()
CMDS=()
add_app() { # dir name cmd
  DIRS+=("$1")
  NAMES+=("$(printf '%s' "$2" | tr '[:lower:]' '[:upper:]' | tr -c 'A-Z0-9\n' '_')")
  CMDS+=("$3")
}

if cmd="$(detect_cmd "$WS")"; then
  add_app "$WS" app "$cmd"
else
  while IFS= read -r dir; do
    [ "$dir" = "$WS" ] && continue
    if cmd="$(detect_cmd "$dir")"; then add_app "$dir" "${dir##*/}" "$cmd"; fi
  done < <(candidate_dirs "$WS")
fi

if [ "${#DIRS[@]}" -eq 0 ]; then
  warn "No dev server found. Add a \"dev\" script to package.json (or a manage.py /"
  warn "FastAPI / Flask / Streamlit entry point), or set \"run\" in .paradev/config.local.json."
  exit 1
fi

# ---- Assign ports ----------------------------------------------------------------
if base="$(allocate_block "$WS")"; then
  span="$PORT_BLOCK_SIZE"
else
  warn "No reserved port block; picking any free port."
  base=$((PORT_RANGE_START + PORT_BLOCK_COUNT * PORT_BLOCK_SIZE))
  span=1000
fi

PORTS=()
taken=" "
next_port() {
  local p="$base"
  while [ "$p" -lt $((base + span)) ]; do
    case "$taken" in *" $p "*) ;; *)
      if ! port_in_use "$p"; then
        echo "$p"
        return 0
      fi ;;
    esac
    p=$((p + 1))
  done
  return 1
}
for i in "${!DIRS[@]}"; do
  p="$(next_port)" || { warn "All ports $base-$((base + span - 1)) are busy. Stop something and retry."; exit 1; }
  PORTS+=("$p")
  taken="$taken$p "
done

PORT_ENV=()
for i in "${!DIRS[@]}"; do
  PORT_ENV+=("PORT_${NAMES[$i]}=${PORTS[$i]}")
  log "${NAMES[$i]}: ${CMDS[$i]//\$PORT/${PORTS[$i]}}  ->  http://localhost:${PORTS[$i]}"
done

# ---- Launch --------------------------------------------------------------------
if [ "${#DIRS[@]}" -eq 1 ]; then
  cd "${DIRS[0]}"
  exec env "${PORT_ENV[@]}" PORT="${PORTS[0]}" sh -c "${CMDS[0]}"
fi

# Several apps: give each its own process group so stopping Run kills all of them.
set -m
PIDS=()
cleanup() {
  trap - EXIT INT TERM HUP
  for pid in ${PIDS[@]+"${PIDS[@]}"}; do kill -TERM -- "-$pid" 2>/dev/null || true; done
}
trap cleanup EXIT
trap 'cleanup; exit 130' INT TERM HUP
for i in "${!DIRS[@]}"; do
  (
    cd "${DIRS[$i]}"
    env "${PORT_ENV[@]}" PORT="${PORTS[$i]}" sh -c "${CMDS[$i]}" 2>&1 | sed "s/^/[${NAMES[$i]}] /"
  ) &
  PIDS+=("$!")
done
wait

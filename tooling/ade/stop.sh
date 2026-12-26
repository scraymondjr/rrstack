#!/usr/bin/env bash
# Stops the workbench started by start.sh.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
[[ -f workbench.pid ]] || { echo "Not running."; exit 0; }
pid=$(cat workbench.pid)
if tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -q "$PWD/server.mjs"; then
  kill "$pid"; for _ in $(seq 30); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
  echo "Stopped."
else echo "Not running."; fi
rm -f workbench.pid

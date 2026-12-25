#!/usr/bin/env bash
# Starts the workbench in the background and prints its address.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
# Demo defaults: the fixture project, unless the caller already named a root.
if [[ -z ${ADE_PROJECT_ROOT:-} && -z ${WORKBENCH_PROJECT_ROOT:-} ]]; then
  export ADE_PROJECT_ROOT="$PWD/fixtures/project"
  export ADE_MODEL_DIR="${ADE_MODEL_DIR:-$PWD/fixtures/project/product-model}"
fi
running() { [[ -f workbench.pid ]] && tr '\0' ' ' < "/proc/$(cat workbench.pid)/cmdline" 2>/dev/null | grep -q "$PWD/server.mjs"; }
if running; then echo "Already running at http://127.0.0.1:${PORT:-4747} (process $(cat workbench.pid))"; exit 0; fi
mkdir -p logs
setsid nohup node "$PWD/server.mjs" >> logs/server.log 2>&1 < /dev/null &
echo $! > workbench.pid
for _ in $(seq 50); do
  if ! running; then sleep 0.1; running || { echo "It did not start:"; tail -3 logs/server.log; rm -f workbench.pid; exit 1; }; fi
  if curl -fs -o /dev/null "http://127.0.0.1:${PORT:-4747}/"; then echo "Workbench is at http://127.0.0.1:${PORT:-4747} (process $(cat workbench.pid))"; exit 0; fi
  sleep 0.1
done
echo "It started but is not answering yet. See logs/server.log"; exit 1

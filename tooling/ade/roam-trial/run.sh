#!/bin/sh
# Runs one test file in the sandbox: ./run.sh <Pi Roam version> <threads|log|pictures|screens|project|continuo|types> [results folder]
# The container gets no network, no mounted folders and no keys. Files go in and out as tar streams.
set -eu
cd "$(dirname "$0")"
name="ade-roam-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
if [ "$2" = types ]; then
  cmd='npx tsc --noEmit -p . && echo "types ok"'
else
  cmd="node --disable-warning=ExperimentalWarning --import @earendil-works/pi-roam/v1/testing/register --test --test-timeout=45000 --test-force-exit test/$2.test.ts"
fi
code=0
COPYFILE_DISABLE=1 tar --no-xattrs --exclude='data*' -cf - plugins test fixtures -C .. log.mjs lib checklist.json package.json |
  docker run -i --name "$name" --network none "ade-roam-trial:$1" sh -c "mkdir -p in ade && tar xf - -C in && mv in/plugins in/test in/fixtures . && mv in/* ade/ && $cmd 2>&1" || code=$?
if [ -n "${3:-}" ]; then docker cp "$name:/tmp/shots/." "$3"; fi
exit $code

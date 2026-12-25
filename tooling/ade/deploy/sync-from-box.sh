#!/usr/bin/env bash
# Optional: send the project files to the server.
# Without --push it only lists what would be sent.
#
# The box's project folder is not one git repository (the workbench has its own inside it), so this
# keeps a separate git directory just for sending: factory, notes, plan and the
# workbench's own files. Your existing repositories are not touched.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: sync-from-box.sh [--push] [--remote URL]
  --push         Actually commit and push (default: list only)
  --remote URL   [REMOTE, required unless REMOTE is set]
Also: PROJECT_DIR, SYNC_GIT_DIR, DEPLOY_BRANCH (main).
EOF
}
KIT_DIR=$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)
PROJECT_DIR=${PROJECT_DIR:-$(cd "$KIT_DIR/../.." && pwd)}
SYNC_GIT_DIR=${SYNC_GIT_DIR:-$HOME/.local/share/ade-sync.git}
REMOTE=${REMOTE:-}
DEPLOY_BRANCH=${DEPLOY_BRANCH:-main}
push=0
while (($#)); do
  case $1 in
    --push) push=1; shift ;;
    --remote) REMOTE=${2:?--remote needs a value}; shift 2 ;;
    --help | -h) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

[[ -f $PROJECT_DIR/workbench/server.mjs ]] || { echo "No workbench under $PROJECT_DIR" >&2; exit 1; }
if ((push)) && [[ -z $REMOTE ]]; then echo "Set REMOTE or pass --remote before --push." >&2; exit 2; fi

# NUL-separated names, relative to the project folder.
files() {
  cd "$PROJECT_DIR"
  local d
  for d in docs notes plan; do
    if [[ -d $d ]]; then find "$d" -type f ! -name '.*' -print0; fi
  done
  git -C workbench ls-files -z --cached --others --exclude-standard |
    while IFS= read -r -d '' f; do
      case $f in data | data[-/]* | shots/* | review-* | BRIEF-* | *.env) continue ;; esac
      if [[ -f workbench/$f ]]; then printf 'workbench/%s\0' "$f"; fi
    done
}

if ((!push)); then
  files | tr '\0' '\n'
  echo "Listed only. Add --push to send to $REMOTE ($DEPLOY_BRANCH)."
  exit 0
fi

[[ -d $SYNC_GIT_DIR ]] || git init -q --bare "$SYNC_GIT_DIR"
g() { git --git-dir="$SYNC_GIT_DIR" --work-tree="$PROJECT_DIR" -c core.bare=false -c core.autocrlf=false "$@"; }

parent=
if [[ -n $(g ls-remote "$REMOTE" "refs/heads/$DEPLOY_BRANCH") ]]; then
  g fetch -q "$REMOTE" "$DEPLOY_BRANCH"
  parent=$(g rev-parse FETCH_HEAD)
fi
rm -f "$SYNC_GIT_DIR/index"
# update-index rather than add: add refuses to look inside a folder that has its own .git.
files | (cd "$PROJECT_DIR" && g update-index --add -z --stdin)
tree=$(g write-tree)
if [[ -n $parent && $tree == $(g rev-parse "$parent^{tree}") ]]; then echo "Nothing new to send."; exit 0; fi
commit=$(GIT_AUTHOR_NAME=box-sync GIT_AUTHOR_EMAIL=box-sync@invalid GIT_COMMITTER_NAME=box-sync GIT_COMMITTER_EMAIL=box-sync@invalid \
  g commit-tree "$tree" ${parent:+-p "$parent"} -m "Sync from the box $(date -u +%Y-%m-%dT%H:%MZ)")
g push "$REMOTE" "$commit:refs/heads/$DEPLOY_BRANCH"

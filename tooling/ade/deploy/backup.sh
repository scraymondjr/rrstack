#!/usr/bin/env bash
# Nightly backup: the git history as a bundle, plus the decisions, checklist and project documents
# (changes made with Apply exist only on the server, so git alone would miss them). Keeps 14 days.
set -euo pipefail
umask 077

APP_USER=${APP_USER:-ade}
PROJECT_DIR=${PROJECT_DIR:-/srv/ade/project}
REPO_DIR=${REPO_DIR:-/srv/git/ade-project.git}
BACKUP_DIR=${BACKUP_DIR:-/var/backups/ade}

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
day=$(date -u +%Y-%m-%d)
tmp=$(mktemp "$BACKUP_DIR/.part.XXXXXX")
trap 'rm -f "$tmp"' EXIT

# git runs as the account that owns the repository; root only writes the result.
as_owner() { if ((EUID == 0)); then runuser -u "$APP_USER" -- "$@"; else "$@"; fi; }
if [[ -n $(as_owner git -C "$REPO_DIR" for-each-ref --count=1) ]]; then
  as_owner git -C "$REPO_DIR" bundle create - --all >"$tmp"
  mv -f "$tmp" "$BACKUP_DIR/workbench-repo-$day.bundle"
else
  echo "Repository is still empty; no bundle."
fi

parts=()
for p in workbench/data workbench/checklist.json docs notes plan; do
  [[ -e $PROJECT_DIR/$p ]] && parts+=("$p")
done
if ((${#parts[@]})); then
  tmp=$(mktemp "$BACKUP_DIR/.part.XXXXXX")
  # tar exits 1 when a file grew while being read (the log is append-only); that copy is still good.
  tar -C "$PROJECT_DIR" -czf "$tmp" "${parts[@]}" || (($? == 1))
  mv -f "$tmp" "$BACKUP_DIR/workbench-files-$day.tar.gz"
else
  echo "No project files yet; nothing to archive."
fi

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'workbench-*' -mtime +13 -delete

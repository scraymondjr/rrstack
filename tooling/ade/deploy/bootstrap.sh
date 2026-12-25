#!/usr/bin/env bash
# Prepares a fresh Ubuntu 24.04 server to run the workbench, reachable only over Tailscale.
# Safe to run again. Holds no secrets. See README.md.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: bootstrap.sh [options]

Run as root on the new server. Safe to run again after any stop.

  --dry-run               Print every command and file, change nothing (no root needed)
  --app-user NAME         Account that runs the app                  [APP_USER, ade]
  --base-dir DIR          Where the project folders live             [BASE_DIR, /srv/ade]
  --repo-dir DIR          Private bare git repository                [REPO_DIR, /srv/git/ade-project.git]
  --backup-dir DIR        Nightly backups                            [BACKUP_DIR, /var/backups/ade]
  --hostname NAME         Name on the tailnet                        [TS_HOSTNAME, ade-workbench]
  --branch NAME           Branch that updates the files              [DEPLOY_BRANCH, main]
  --claude-version V      latest, stable or a version number         [CLAUDE_VERSION, latest]
  --tailscale-wait SECS   How long to wait for the login approval    [TAILSCALE_WAIT, 600]
  --help                  This text

Exit codes: 0 done, 1 error, 2 bad option, 3 waiting on you (follow the message, then run again).
EOF
}

APP_USER=${APP_USER:-ade}
BASE_DIR=${BASE_DIR:-/srv/ade}
REPO_DIR=${REPO_DIR:-/srv/git/ade-project.git}
BACKUP_DIR=${BACKUP_DIR:-/var/backups/ade}
TS_HOSTNAME=${TS_HOSTNAME:-ade-workbench}
DEPLOY_BRANCH=${DEPLOY_BRANCH:-main}
CLAUDE_VERSION=${CLAUDE_VERSION:-latest}
TAILSCALE_WAIT=${TAILSCALE_WAIT:-600}
DRY_RUN=0

while (($#)); do
  case $1 in
    --dry-run) DRY_RUN=1; shift ;;
    --help | -h) usage; exit 0 ;;
    --app-user | --base-dir | --repo-dir | --backup-dir | --hostname | --branch | --claude-version | --tailscale-wait)
      (($# >= 2)) || { echo "$1 needs a value" >&2; exit 2; }
      case $1 in
        --app-user) APP_USER=$2 ;;
        --base-dir) BASE_DIR=$2 ;;
        --repo-dir) REPO_DIR=$2 ;;
        --backup-dir) BACKUP_DIR=$2 ;;
        --hostname) TS_HOSTNAME=$2 ;;
        --branch) DEPLOY_BRANCH=$2 ;;
        --claude-version) CLAUDE_VERSION=$2 ;;
        --tailscale-wait) TAILSCALE_WAIT=$2 ;;
      esac
      shift 2 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

say() { printf '\n== %s\n' "$*"; }
note() { printf '   %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

# These end up in unit files, sudoers and shell commands, so keep them plain.
[[ $APP_USER =~ ^[a-z_][a-z0-9_-]{0,30}$ && $APP_USER != root ]] || die "APP_USER must be a plain non-root account name."
for d in "$BASE_DIR" "$REPO_DIR" "$BACKUP_DIR"; do [[ $d =~ ^(/[A-Za-z0-9._-]+)+$ && $d != *..* ]] || die "Not a plain absolute folder: $d"; done
[[ $TS_HOSTNAME =~ ^[a-z0-9-]{1,63}$ ]] || die "Hostname may use a-z, 0-9 and -."
[[ $DEPLOY_BRANCH =~ ^[A-Za-z0-9._/-]+$ ]] || die "Odd branch name."
[[ $CLAUDE_VERSION =~ ^(latest|stable|[0-9]+\.[0-9]+\.[0-9]+)$ ]] || die "CLAUDE_VERSION must be latest, stable or x.y.z."
[[ $TAILSCALE_WAIT =~ ^[0-9]+$ ]] || die "--tailscale-wait takes seconds."

KIT_DIR=$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)
PROJECT_DIR=$BASE_DIR/project
MODEL_DIR=$PROJECT_DIR/product-model
APP_DIR=$PROJECT_DIR/workbench
APP_HOME=/home/$APP_USER  # privacy-allow: deploy script expands the app account home
CLAUDE_BIN=$APP_HOME/.local/bin/claude
ENV_FILE=/etc/workbench.env
export DEBIAN_FRONTEND=noninteractive
unset ANTHROPIC_API_KEY

# ---- the only ways this script changes anything --------------------------------
run() {
  if ((DRY_RUN)); then printf '   + '; printf '%q ' "$@"; printf '\n'; else "$@"; fi
}
as_app() { run runuser -u "$APP_USER" -- env "HOME=$APP_HOME" "$@"; }
# write_file PATH MODE OWNER:GROUP  (content on stdin)
write_file() {
  local path=$1 mode=$2 owner=$3 tmp
  if ((DRY_RUN)); then
    printf '   + write %s (mode %s, %s):\n' "$path" "$mode" "$owner"; sed 's/^/   |   /'; return
  fi
  tmp=$(mktemp "$(dirname "$path")/.bootstrap.XXXXXX")
  cat >"$tmp"
  chown "$owner" "$tmp"; chmod "$mode" "$tmp"; mv -f "$tmp" "$path"
}
# A dry run assumes a fresh server, so it shows everything and depends on nothing here.
already() { ((!DRY_RUN)) && "$@" >/dev/null 2>&1; }
apt_get() { run apt-get -o DPkg::Lock::Timeout=300 "$@"; }

check_env_file() {
  [[ -e $ENV_FILE && -r $ENV_FILE ]] || return 0
  if grep -Eq '^[[:space:]]*(export[[:space:]]+)?ANTHROPIC_API_KEY[[:space:]]*=' "$ENV_FILE"; then
    die "$ENV_FILE sets ANTHROPIC_API_KEY. Refusing to continue: that key bills per use instead of using the Claude subscription. Remove the line (sudoedit $ENV_FILE) and run again."
  fi
}

preflight() {
  if ((DRY_RUN)); then
    echo "DRY RUN: nothing will be changed. Shown as for a fresh server."
  else
    ((EUID == 0)) || die "Run as root (or use --dry-run)."
    # shellcheck source=/dev/null
    . /etc/os-release
    [[ $ID == ubuntu && $VERSION_ID == 24.04 ]] || die "This is for Ubuntu 24.04; found $PRETTY_NAME."
  fi
  check_env_file # before changing anything
  cd /           # so commands run as the app account don't start in a folder it can't read
  local f
  for f in post-receive backup.sh; do [[ -f $KIT_DIR/$f ]] || die "Missing $KIT_DIR/$f. Copy the whole deploy folder."; done
}

harden() {
  say "1. Account, SSH, updates, swap, firewall"
  apt_get update
  apt_get install -y ca-certificates curl gnupg git openssh-server sudo ufw unattended-upgrades

  already id "$APP_USER" || run useradd --create-home --shell /bin/bash "$APP_USER"
  run usermod -aG sudo "$APP_USER"
  write_file /etc/sudoers.d/90-workbench-app 440 root:root <<EOF
$APP_USER ALL=(ALL) NOPASSWD:ALL
EOF
  run visudo -cf /etc/sudoers.d/90-workbench-app

  run install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$APP_HOME/.ssh"
  if ((DRY_RUN)) || { [[ -s /root/.ssh/authorized_keys ]] && [[ ! -s $APP_HOME/.ssh/authorized_keys ]]; }; then
    run install -m 600 -o "$APP_USER" -g "$APP_USER" /root/.ssh/authorized_keys "$APP_HOME/.ssh/authorized_keys"
  fi
  # Turning passwords off with no key in place would lock everyone out.
  if ((!DRY_RUN)) && [[ ! -s $APP_HOME/.ssh/authorized_keys ]]; then
    die "Neither root nor $APP_USER has an SSH key. Add one to /root/.ssh/authorized_keys and run again."
  fi
  # 00- because sshd keeps the first value it reads, and cloud images ship 50-cloud-init.conf.
  run mkdir -p /etc/ssh/sshd_config.d /run/sshd
  write_file /etc/ssh/sshd_config.d/00-workbench-hardening.conf 644 root:root <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
  run sshd -t
  run systemctl try-reload-or-restart ssh

  write_file /etc/apt/apt.conf.d/20auto-upgrades 644 root:root <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
  run systemctl enable --now unattended-upgrades

  if ((DRY_RUN)) || [[ -z $(swapon --show --noheadings) ]]; then
    if ((DRY_RUN)) || [[ ! -e /swapfile ]]; then
      run fallocate -l 2G /swapfile
      run chmod 600 /swapfile
      run mkswap /swapfile
    fi
    run swapon /swapfile
    already grep -q '^/swapfile ' /etc/fstab || run sh -c "echo '/swapfile none swap sw 0 0' >> /etc/fstab"
  else
    note "Swap already present."
  fi

  run ufw default deny incoming
  run ufw default allow outgoing
  # Once SSH has been moved to Tailscale, a rerun must not open it to the internet again.
  if ! already sh -c "ufw show added | grep -q 'allow in on tailscale0 to any port 22'"; then
    run ufw allow 22/tcp
  fi
  local p
  for p in 80 80/tcp 443 443/tcp 4747 4747/tcp; do run ufw delete allow "$p"; done
  run ufw --force enable
}

install_tools() {
  say "2. Node 24 (NodeSource) and Claude Code (native installer)"
  if already sh -c 'node -e "process.exit(+process.versions.node.split(\".\")[0] >= 24 ? 0 : 1)"'; then
    note "Node $(node -v) already installed."
  else
    run install -d -m 755 /etc/apt/keyrings
    run sh -c 'curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg'
    write_file /etc/apt/sources.list.d/nodesource.list 644 root:root <<'EOF'
deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main
EOF
    write_file /etc/apt/preferences.d/nodesource 644 root:root <<'EOF'
Package: nodejs
Pin: origin deb.nodesource.com
Pin-Priority: 600
EOF
    apt_get update
    apt_get install -y nodejs
  fi
  if already test -x "$CLAUDE_BIN"; then
    note "Claude Code already installed."
  else
    # Official native installer, run as the app account: puts the command at ~/.local/bin/claude.
    as_app bash -c "set -euo pipefail; t=\$(mktemp); curl -fsSL https://claude.ai/install.sh -o \"\$t\"; bash \"\$t\" $CLAUDE_VERSION; rm -f \"\$t\""
  fi
  run install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$APP_HOME/.claude"
  # The app relies on --restricted to fence Claude in; say so early if this build lacks it.
  if ((!DRY_RUN)) && [[ $(runuser -u "$APP_USER" -- env "HOME=$APP_HOME" "$CLAUDE_BIN" --help) != *--restricted* ]]; then
    die "This Claude Code has no --restricted option, which the workbench needs. Run again with --claude-version latest after removing $CLAUDE_BIN."
  fi
}

tailscale_state() {
  tailscale status --json 2>/dev/null | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{try{const s=JSON.parse(t);console.log(s.BackendState+" "+String(s.Self?.DNSName||"").replace(/\.$/,""))}catch{console.log("Unknown ")}})'
}

join_tailnet() {
  say "3. Tailscale"
  if ! already command -v tailscale; then
    run sh -c 'set -e; t=$(mktemp); curl -fsSL https://tailscale.com/install.sh -o "$t"; sh "$t"; rm -f "$t"'
  fi
  run systemctl enable --now tailscaled
  DNS_NAME="$TS_HOSTNAME.tailXXXX.ts.net"
  if ((DRY_RUN)); then
    run tailscale up --ssh=false "--hostname=$TS_HOSTNAME" "--timeout=${TAILSCALE_WAIT}s"
    note "(stops here with exit code 3 if the login link is not approved in time)"
  else
    local state name
    read -r state name <<<"$(tailscale_state)"
    if [[ $state != Running ]]; then
      note "A login link appears below. Open it in your browser and approve this server."
      tailscale up --ssh=false "--hostname=$TS_HOSTNAME" "--timeout=${TAILSCALE_WAIT}s" || true
      read -r state name <<<"$(tailscale_state)"
    fi
    if [[ $state != Running ]]; then
      printf '\nWAITING ON YOU: Tailscale is not connected yet (state: %s).\nApprove the login link above, or run "sudo tailscale up --ssh=false --hostname=%s" for a new one.\nThen run this script again. SSH on port 22 is still open, so you are not locked out.\n' "$state" "$TS_HOSTNAME"
      exit 3
    fi
    DNS_NAME=${name:-$DNS_NAME}
  fi
  # Connected: from now on SSH only over Tailscale. Your current session stays open.
  run ufw allow in on tailscale0 to any port 22 proto tcp
  run ufw delete allow 22/tcp
  run ufw delete allow 22
  run ufw delete allow OpenSSH
  note "SSH now answers only over Tailscale: ssh $APP_USER@$DNS_NAME"
}

layout() {
  say "4. Folders"
  run install -d -m 755 "$BASE_DIR"
  local d
  for d in "$PROJECT_DIR" "$MODEL_DIR" "$APP_DIR"; do run install -d -m 750 -o "$APP_USER" -g "$APP_USER" "$d"; done
}

env_file() {
  say "5. $ENV_FILE"
  check_env_file
  if ((!DRY_RUN)) && [[ -e $ENV_FILE ]]; then
    note "Already there; left exactly as it is."
    run chown root:root "$ENV_FILE"; run chmod 600 "$ENV_FILE"
    return
  fi
  write_file "$ENV_FILE" 600 root:root <<EOF
# Read by workbench.service. Edit with: sudoedit $ENV_FILE ; then: sudo systemctl restart workbench
# Never add ANTHROPIC_API_KEY here.
WORKBENCH_PUBLIC_ORIGIN=https://$DNS_NAME
WORKBENCH_PROJECT_ROOT=$PROJECT_DIR
WORKBENCH_REAL_ROOT=$PROJECT_DIR
WORKBENCH_MODEL_DIR=$MODEL_DIR
WORKBENCH_CLAUDE_BIN=$CLAUDE_BIN
CLAUDE_CONFIG_DIR=$APP_HOME/.claude
PORT=4747
# Get one with "claude setup-token", remove the # and paste it after the =.
# CLAUDE_CODE_OAUTH_TOKEN=
EOF
}

service() {
  say "6. workbench.service"
  write_file /etc/systemd/system/workbench.service 644 root:root <<EOF
[Unit]
Description=ADE workbench
After=network-online.target
Wants=network-online.target
ConditionPathExists=$APP_DIR/server.mjs

[Service]
User=$APP_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
UnsetEnvironment=ANTHROPIC_API_KEY
ExecStart=/usr/bin/node server.mjs
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=read-only
ReadWritePaths=$PROJECT_DIR $APP_HOME/.claude
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true

[Install]
WantedBy=multi-user.target
EOF
  run systemctl daemon-reload
  run systemctl enable workbench
  if ((DRY_RUN)) || [[ -f $APP_DIR/server.mjs ]]; then
    run systemctl restart workbench
  else
    note "Not started: no app files in $APP_DIR yet. Copy them (README step 4), then run this script again."
  fi
}

serve() {
  say "7. Private HTTPS over Tailscale"
  local port=4747
  if ((!DRY_RUN)); then port=$(sed -n 's/^PORT=\([0-9]\{1,5\}\)$/\1/p' "$ENV_FILE" | tail -1); port=${port:-4747}; fi
  if ! run timeout 60 tailscale serve --bg --https=443 "http://127.0.0.1:$port"; then
    printf '\nWAITING ON YOU: "tailscale serve" did not finish. In the Tailscale admin console turn on MagicDNS\nand HTTPS certificates (DNS page), then run this script again.\n'
    exit 3
  fi
}

git_repo() {
  say "8. Private git repository"
  run install -d -m 755 "$(dirname "$REPO_DIR")"
  run install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$REPO_DIR"
  already test -f "$REPO_DIR/HEAD" || as_app git init --bare "--initial-branch=$DEPLOY_BRANCH" "$REPO_DIR"
  as_app git -C "$REPO_DIR" config receive.denyNonFastForwards true
  as_app git -C "$REPO_DIR" config receive.denyDeletes true
  as_app git -C "$REPO_DIR" config receive.fsckObjects true
  as_app git -C "$REPO_DIR" config workbench.worktree "$PROJECT_DIR"
  as_app git -C "$REPO_DIR" config workbench.branch "$DEPLOY_BRANCH"
  write_file "$REPO_DIR/hooks/post-receive" 755 "$APP_USER:$APP_USER" <"$KIT_DIR/post-receive"
}

backups() {
  say "9. Nightly backup"
  run install -d -m 700 -o root -g root "$BACKUP_DIR"
  write_file /usr/local/sbin/workbench-backup 700 root:root <"$KIT_DIR/backup.sh"
  write_file /etc/systemd/system/workbench-backup.service 644 root:root <<EOF
[Unit]
Description=Back up the workbench

[Service]
Type=oneshot
Environment=APP_USER=$APP_USER
Environment=PROJECT_DIR=$PROJECT_DIR
Environment=REPO_DIR=$REPO_DIR
Environment=BACKUP_DIR=$BACKUP_DIR
ExecStart=/usr/local/sbin/workbench-backup
EOF
  write_file /etc/systemd/system/workbench-backup.timer 644 root:root <<'EOF'
[Unit]
Description=Back up the workbench every night

[Timer]
OnCalendar=*-*-* 10:30:00 UTC
Persistent=true
RandomizedDelaySec=15min

[Install]
WantedBy=timers.target
EOF
  run systemctl daemon-reload
  run systemctl enable --now workbench-backup.timer
}

finish() {
  say "Done"
  cat <<EOF
   Left for you (details in README.md):
   - sudoedit $ENV_FILE
       WORKBENCH_PUBLIC_ORIGIN=https://$DNS_NAME
       CLAUDE_CODE_OAUTH_TOKEN=<from "claude setup-token">
     then: sudo systemctl restart workbench
   - In the Tailscale admin console, turn off key expiry for this server.
EOF
}

preflight
harden
install_tools
join_tailnet
layout
env_file
service
serve
git_repo
backups
finish

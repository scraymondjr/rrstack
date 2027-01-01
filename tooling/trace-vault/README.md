# trace-vault

> **Warning: traces are sensitive.** Session transcripts can hold API keys, tokens, pasted `.env` files, source code, and private or employer data. The archive must **never** live inside this public repository or any other git checkout that gets pushed. `archive` and `sync` refuse a `--dest` inside the rrstack checkout or inside any clone whose remote is `scraymondjr/rrstack`. Keep the staging archive private (it is created with mode 700, files 600), and send it off the machine only through an encrypted remote.

`trace-vault` keeps AI coding-agent session traces for the long term. Harnesses delete or move old sessions on their own schedule (Claude Code and Gemini CLI delete after 30 days by default), and a disk failure or a wiped laptop loses the rest. This tool:

1. **audits** which harnesses are installed and how each one prunes sessions (read-only),
2. **proposes** the setting change that stops pruning, and applies it only after approval,
3. **archives** every session incrementally into a local staging archive,
4. **syncs** that staging archive to remote storage with rclone, verifies it, and can then drop the local staged copies,
5. **prints** a launchd plist and a cron line that run archive then sync daily.

It complements the [`agent-history`](../../core/skills/agent-history/SKILL.md) skill, which parses Claude Code and Codex sessions into SQLite for queries about repeated actions and cost. `agent-history` reads what is still on disk; trace-vault keeps the raw files after a harness would have deleted them. Archive first, then query. See [Reading the archive](#reading-the-archive).

Python 3.9+ standard library only. `zstd` is used when it is on `PATH`, otherwise gzip. `sync` needs [rclone](https://rclone.org/).

## Quick start

```bash
python3 tooling/trace-vault/trace_vault.py audit
python3 tooling/trace-vault/trace_vault.py keep --dry-run
python3 tooling/trace-vault/trace_vault.py archive --dest ~/agent-traces
python3 tooling/trace-vault/trace_vault.py sync --dest ~/agent-traces --remote gdrive-crypt:agent-traces
python3 tooling/trace-vault/trace_vault.py schedule --remote gdrive-crypt:agent-traces
```

`--home DIR` points any command at another home directory (used by the tests).

## Commands

### `audit`

Read-only. Prints one row per harness found: paths, session count, size, oldest session date, the current retention setting, and the effective pruning. `--all` lists harnesses that were not found, `--json` prints JSON, `--harness NAME` limits the output.

### `keep`

Shows the exact change, as a diff, for each harness that prunes by default:

| Harness | Change |
| --- | --- |
| Claude Code | `"cleanupPeriodDays": 3650` in `~/.claude/settings.json` (about 10 years; `0` is rejected by Claude Code) |
| Gemini CLI | `"general": {"sessionRetention": {"enabled": false}}` in `~/.gemini/settings.json` |

Nothing is written unless you approve. Approval is per harness: answer `y` at the prompt, or pass `--harness claude --yes`. `--yes` with no harness, or with several, is refused. Before writing, `keep` copies the config to `<file>.trace-vault-backup-<timestamp>` next to it. Other harnesses have no pruning setting to change; `keep --harness codex` says so.

Managed settings from an organization override user settings in Claude Code. If `audit` shows a managed value, change it there instead.

Changing settings is optional. The daily `archive` + `sync` keeps a copy even if a harness keeps pruning, as long as it runs more often than the shortest retention period.

### `archive --dest <dir>`

Incremental copy of every session file into the staging archive (default `~/agent-traces`, or `$TRACE_VAULT_DEST`).

- Layout: `<harness>/<yyyy>/<mm>/<path relative to the harness folder>`, with `.gz` (or `.zst`) added. The year and month come from the file's modification time.
- `manifest.jsonl` gets one line per archived version: `harness`, `original_path`, `sha256` (of the source bytes), `archived_sha256`, `size`, `source_size`, `mtime`, `archived_at`, `archive_path`, `redacted`, `redactions`.
- Idempotent: a file whose content hash has not changed is skipped. A session that grew is archived again as a new version (`<name>.<hash12>.jsonl.gz`), and older versions stay.
- Content-hash dedup: identical bytes found at another path reuse the existing archived copy.
- SQLite stores (opencode `opencode.db`, Cursor `state.vscdb` and `store.db`) are copied with the SQLite backup API, so the copy is consistent and includes WAL contents.
- Never deletes or modifies source sessions.
- `--redact` masks obvious secrets in the archived copy: private keys, JWTs, bearer tokens, common API key and token shapes, URL passwords, and `KEY=value` or `"key": "value"` pairs whose key looks like a secret. **Best effort only.** New key shapes, secrets split across lines, and anything inside already-compressed files get through. Treat every archive as sensitive even when redacted. Redaction changes the bytes, so a redacted archive and an unredacted one are separate versions.
- `--restage-missing` copies files again that were archived, synced, and pruned from staging.

### `sync --remote <rclone-remote:path>`

Pushes the staging archive to the remote with `rclone copy`. It uses `copy`, never `rclone sync`, so files pruned from staging are never deleted from the remote.

After copying, it verifies: `rclone cryptcheck --one-way` for a crypt remote, `rclone check --one-way` otherwise, falling back to the other if the first does not apply. The remote type is read from `rclone config dump`; only the `type` field is used and nothing from the config is printed.

`--prune-local-after-sync` (off by default) deletes the staged copies **only after** verification passes. It keeps `manifest.jsonl` and records pruned paths in `.trace-vault/pruned.jsonl`, so the next `archive` does not copy them again. It never touches the harnesses' original sessions. If verification fails, nothing is deleted and the exit code is 1.

`--password-command CMD` is passed to rclone, for an rclone config that is password-encrypted.

### `schedule`

Prints, and never installs, a launchd plist (macOS) and a cron line that run `archive` and then `sync` daily at 03:15 (`--hour` changes the hour). Options: `--dest`, `--remote`, `--redact`, `--prune-local-after-sync`, `--password-command`.

## Remote storage: Google Drive with client-side encryption

The long-term home is off the machine. The recommended setup is an rclone **crypt** remote layered on a **Google Drive** remote, so files are encrypted on your Mac before they reach Drive. Google One storage counts toward the same quota.

1. Install rclone: `brew install rclone`.
2. Create the Drive remote:

   ```bash
   rclone config
   # n) New remote
   # name> gdrive
   # Storage> drive
   # scope> drive.file     (only files rclone creates; or "drive" for full access)
   # Follow the browser sign-in, then y) Yes this is OK, q) Quit
   ```

3. Create the crypt remote on top of a folder in Drive:

   ```bash
   rclone config
   # n) New remote
   # name> gdrive-crypt
   # Storage> crypt
   # remote> gdrive:agent-traces
   # filename_encryption> standard
   # directory_name_encryption> true
   # password> g          (generate a strong password; save it in 1Password)
   # password2> g         (generate a salt; save it too)
   ```

   Without the password and salt the remote cannot be decrypted. Store both in 1Password.
4. Optional, recommended: encrypt the rclone config itself (`rclone config` → `s`) so the stored crypt password is not readable on disk.
5. Test:

   ```bash
   python3 tooling/trace-vault/trace_vault.py archive
   python3 tooling/trace-vault/trace_vault.py sync --remote gdrive-crypt:agent-traces
   rclone lsd gdrive-crypt:
   ```

### Unlocking an encrypted rclone config without typing the password

If the config is encrypted, scheduled runs need its password from somewhere other than the terminal. Use one of:

- **macOS Keychain.** Store it once with `security add-generic-password -a "$USER" -s rclone-config -w` (it prompts for the value), then run sync with
  `--password-command "security find-generic-password -a $USER -s rclone-config -w"`.
- **1Password CLI.** `--password-command "op read op://<vault>/<item>/password"`, which needs `op` signed in.

Never put the password, the salt, or an rclone config file in this repository. `RCLONE_CONFIG_PASS` also works for interactive shells, but a password command keeps it out of shell history and crontab files.

### Daily schedule

```bash
python3 tooling/trace-vault/trace_vault.py schedule --remote gdrive-crypt:agent-traces \
  --password-command "security find-generic-password -a $USER -s rclone-config -w"
```

macOS: save the printed plist as `~/Library/LaunchAgents/com.rrstack.trace-vault.plist`, then run `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.rrstack.trace-vault.plist`. Check the log at `~/Library/Logs/trace-vault.log`. Remove it with `launchctl bootout gui/$(id -u)/com.rrstack.trace-vault`.

cron: run `crontab -e` and add the printed line.

launchd runs a missed job when the Mac wakes, which suits a laptop.

### Alternatives

- **Cloudflare R2 or Backblaze B2 with restic.** Encrypted, deduplicated snapshots with history. Point restic at `~/agent-traces` and keep credentials in env vars or `op://` references.
- **Later, a better local option.** A NAS or external disk with encryption can hold a second copy, but the off-machine copy stays the long-term home.
- Avoid a private git repo with Git LFS: traces grow to gigabytes, and LFS quotas and history make it expensive and awkward.

## Harnesses

| Harness | Where sessions are | Default pruning | Setting to stop it | Status |
| --- | --- | --- | --- | --- |
| Claude Code | `~/.claude/projects/<project>/<session>.jsonl`, plus `<session>/subagents/`; prompt history in `~/.claude/history.jsonl` | Deletes transcripts older than `cleanupPeriodDays`, default 30, minimum 1; `0` is rejected. Desktop and Cowork sessions are kept by default in recent versions | `cleanupPeriodDays: 3650` in `~/.claude/settings.json` | Verified: [Claude Code docs, application data](https://code.claude.com/docs/en/claude-directory) |
| OpenAI Codex CLI | `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` (or `.jsonl.zst`), `~/.codex/archived_sessions/`; respects `CODEX_HOME` | No scheduled deletion found; old rollouts are compressed in place | None needed | Verified against source: [openai/codex](https://github.com/openai/codex/tree/cfbdbdcc4a6308425c91e70d30fca332f1bdd530) |
| Cursor | `~/.cursor/projects/<project>/agent-transcripts/<session>/<session>.jsonl`, `~/.cursor/chats/<workspace>/<session>/store.db`, `state.vscdb` in `~/Library/Application Support/Cursor/User/` (macOS) or `~/.config/Cursor/User/` | No scheduled deletion known; "Developer: Delete Old Chats" is manual | None known | Partly verified: paths from community write-ups, not official Cursor docs |
| opencode | `~/.local/share/opencode/opencode.db` (older builds: `storage/` JSON); respects `XDG_DATA_HOME` and `OPENCODE_DB` | No scheduled deletion of sessions found | None needed | Verified against source: [anomalyco/opencode](https://github.com/anomalyco/opencode/tree/02b2f38ce01d202bf32978b015a0a4a211bf2ca3) |
| Gemini CLI | `~/.gemini/tmp/<project_hash>/chats/` | `general.sessionRetention`: enabled, `maxAge` 30d, optional `maxCount` | `general.sessionRetention.enabled: false` in `~/.gemini/settings.json` | Verified: [Gemini CLI session management](https://geminicli.com/docs/cli/session-management) |
| Aider | `.aider.chat.history.md` in each git repo root (or the working directory) | None; append-only, but lost if the checkout is deleted | None needed | Verified against source: [Aider-AI/aider](https://github.com/Aider-AI/aider/tree/5dc9490bb35f9729ef2c95d00a19ccd30c26339c). `audit` searches the home folder up to 6 levels deep, plus `$TRACE_VAULT_AIDER_ROOTS` |
| Cline | `~/.cline/data/sessions/` and `~/.cline/data/db/`; VS Code extension tasks in the editor's `globalStorage/saoudrizwan.claude-dev/` | No scheduled deletion found | None known | Partly verified: [cline/cline](https://github.com/cline/cline/tree/9989d14323e87ca176c90916100e9437751b9129) paths checked, retention not documented |
| Roo Code | Editor `globalStorage/rooveterinaryinc.roo-cline/tasks/`, or `customStoragePath` | No scheduled deletion found | None known | Partly verified: [RooCodeInc/Roo-Code](https://github.com/RooCodeInc/Roo-Code/tree/b867ec9145750d0ae1ff7f02d35406e9bf2a0b16) |
| OMP (Oh My Pi) | `~/.omp/agent/sessions/`, archived sessions in `~/.omp/agent/archive/sessions/` | `omp gc --apply` moves sessions idle 30+ days (`gc.coldArchiveAfterDays`) to the archive as `.jsonl.gz`; they are kept, not deleted. `gc.strip` (off by default) rewrites idle transcripts without provider replay data | None needed; leave `gc.strip` off to keep full transcripts | Verified against source: [can1357/oh-my-pi](https://github.com/can1357/oh-my-pi/tree/7b1cdd452dae9650787ed1a42058ea1ee646d643). OMP is the Oh My Pi coding agent, a fork of Pi |

Cursor IDE side-panel chats stored only as blobs inside `state.vscdb` are archived as the whole database file.

## Reading the archive

Archived files are plain harness files, compressed. To query Claude Code or Codex history that a harness has since deleted, decompress the archive into a scratch folder outside any repo and point `agent-history` at it:

```bash
mkdir -p /tmp/trace-restore/claude/projects /tmp/trace-restore/codex/sessions
# example: restore one Claude project folder
for f in ~/agent-traces/claude/*/*/-Users-example-app/*.gz; do gzip -dc "$f" > "/tmp/trace-restore/claude/projects/-Users-example-app/$(basename "$f" .gz)"; done
bin/agent-history --db /tmp/trace-restore/history.sqlite ingest --claude-root /tmp/trace-restore/claude
```

If staged copies were pruned after sync, fetch them back first with `rclone copy gdrive-crypt:agent-traces ~/agent-traces`. Delete the scratch folder when done.

## Tests

```bash
python3 -m unittest discover -s tooling/trace-vault/tests -v
```

The tests build synthetic home folders in a temporary directory and put a fake `rclone` on `PATH`. They use no real traces. CI runs them.

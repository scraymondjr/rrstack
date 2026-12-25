# Optional server kit

This kit can put the workbench on a server you control. It does not pick a cloud, DNS, or hosting vendor. The app still listens on `127.0.0.1`. If you need to open it from another device, put a private HTTPS reverse proxy of your choice in front and set `ADE_PUBLIC_ORIGIN` (or `WORKBENCH_PUBLIC_ORIGIN`) to that one https address.

Nothing here has been run on a real server yet; see `VALIDATION.md`.

| File | What it does |
|---|---|
| `bootstrap.sh` | Sets up an Ubuntu 24.04 server. Run as root; safe to run again. |
| `post-receive` | Updates the server's files after a push. |
| `backup.sh` | Nightly backup, installed by bootstrap. |
| `sync-from-box.sh` | Optional: push project files from a development machine. |

## Before you start

- **Memory:** Claude Code asks for 4 GB or more. A 2 GB machine can add swap and may be fine for one question at a time.
- **Who can approve:** the app has no sign-in. Any device that can reach the app can click Approve. Keep the public address private.

## Steps

**1. Create the server.** Ubuntu 24.04, with your SSH key added.

**2. Copy the kit over and look first.**

```bash
scp -r deploy root@SERVER_IP:/root/deploy
ssh root@SERVER_IP /root/deploy/bootstrap.sh --dry-run
```

The dry run prints every command and file and changes nothing. It needs no root, so it also runs here: `deploy/bootstrap.sh --dry-run`.

**3. Run it.**

```bash
ssh -t root@SERVER_IP /root/deploy/bootstrap.sh
```

If you use a private network login, approve it when asked. If the script says `WAITING ON YOU` (exit code 3), do what it says and run it again.

**4. Copy the project and the app.** The project folder holds `docs/`, `notes/`, `plan/`, `product-model/`, and `workbench/`.

```bash
tar -czf - --exclude=workbench/.git --exclude='workbench/data-*' --exclude=workbench/logs --exclude=workbench/workbench.pid \
  docs notes plan product-model workbench |
  ssh ade@SERVER 'tar -xzf - -C /srv/ade/project'
```

Then start it: `ssh -t ade@SERVER sudo /root/deploy/bootstrap.sh`.

**5. Add the Claude token.** Run `claude setup-token`, then on the server:

```bash
sudoedit /etc/workbench.env
#   CLAUDE_CODE_OAUTH_TOKEN=<the token>
#   ADE_PUBLIC_ORIGIN=https://workbench.example
sudo systemctl restart workbench
```

Never add `ANTHROPIC_API_KEY`: it bills per use. Bootstrap refuses to run if it finds it.

## Check it

```bash
systemctl status workbench
journalctl -u workbench -n 20
curl -s -o /dev/null -w '%{http_code}\n' -H "Host: workbench.example" http://127.0.0.1:4747/
curl -s -o /dev/null -w '%{http_code}\n' -H "Host: evil.example" http://127.0.0.1:4747/
```

## Keeping files in step

Bootstrap creates `/srv/git/ade-project.git`. Pushing to its `main` branch updates the server's files:

- `checklist.json` is never overwritten once the server has one.
- `workbench/data` is never touched.
- A file changed on the server is kept, and the push says so.

```bash
REMOTE=ssh://ade@SERVER/srv/git/ade-project.git deploy/sync-from-box.sh
REMOTE=ssh://ade@SERVER/srv/git/ade-project.git deploy/sync-from-box.sh --push
```

## Backups

Every night, in `/var/backups/ade` (root only, 14 days): a git bundle of the repository, and an archive of `workbench/data`, `checklist.json`, `docs`, `notes`, `plan`, and `product-model`. Copy them off the server now and then.

## Options

`bootstrap.sh --help` lists them: app user (default `ade`), folders, hostname, branch, and Claude Code version.

Installed from: Node 24; Claude Code with the official installer; and, if you choose it, a private network tool of your own. This kit does not require a particular cloud or DNS provider.

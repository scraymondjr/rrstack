# How agents get API keys

`bin/setup` asks how agents on this machine should get API keys. This page explains the three answers, what each one protects, and what it does not.

| Choice | What happens | What it does not protect |
| --- | --- | --- |
| **Proxy** (default) | A local proxy adds the key to each request. The agent and its command never hold the key. | What an approved command does with the service. An agent running as you that reads local files or keychain items (see [Limits](#limits)). |
| **Per-command injection** | One named command gets the key in its environment, through `op run` or `infisical run`. No plaintext files. | That command, and any agent that runs it, can read the key. |
| **Decide later** | Nothing changes. Resume with `bin/setup --secrets proxy`. | Nothing is set up. |

Whatever you choose, `bin/setup` can add one secrets rule to your global agent instructions: never ask for, print, or save a key.

## Proxy

![An agent runs a command through bin/vault-run after you approve it. The command's request goes to a proxy on 127.0.0.1, which adds the key from Infisical Agent Vault and sends it on to the service.](secrets-proxy.png)

Editable source: [secrets-proxy.html](secrets-proxy.html).

The provider is [Infisical Agent Vault](https://infisical.com/docs/documentation/platform/agent-vault/how-it-works). Everything specific to it is in one class, `AgentVault`, in `bin/setup`.

### What bin/setup does

| Step | Where | Notes |
| --- | --- | --- |
| Install the `infisical` CLI | `brew install infisical/get-cli/infisical`, or `npm install -g @infisical/cli` | Asks first |
| Sign in | Your browser, the Infisical dashboard | You sign in yourself. `bin/setup` never needs a CLI login, and warns if one is saved |
| Project, test service, bundle | Dashboard | You paste the project ID. A test service for `postman-echo.com` uses a dummy key that `bin/setup` makes up |
| Machine identity | Dashboard | **Member** role, granted only the bundles agents may use. Its client secret goes to the login keychain |
| Proxy | Dashboard, then this Mac | Traffic policy **Service hosts only**. The token goes to the keychain. The proxy listens on `127.0.0.1:17323` only |
| Start at login | `~/Library/LaunchAgents/com.rrstack.agent-vault-proxy.plist` | macOS, optional. The plist holds no token; a start script reads it from the keychain |
| Wiring test | `bin/vault-run` with the test bundle | Shows the dummy key reached the echo service and was never in the command's environment or arguments |

Secrets never pass through `bin/setup`. You paste each one into the `security` prompt, which writes it to the login keychain.

### Running a command with a key

```bash
bin/vault-run --bundle github-read --ttl 15m -- gh api user
```

1. A macOS dialog shows the command, the bundle, and the time limit. **Deny** is the default, and the answer after two minutes.
2. The keychain asks before it hands over the machine identity's secret.
3. `vault-run` creates a session for that one bundle and time limit, then starts the command with `infisical agent-vault run`. The command gets the proxy address, the session token, and the proxy's CA certificate. It never gets the key or the machine identity.
4. When the command exits, the session is revoked.

On Linux there is no dialog an agent cannot answer, so `vault-run` refuses. Run `infisical agent-vault run` yourself in your own terminal.

A bundle is the list of services a session may use. To give an agent one service, make a bundle that holds only that service.

### Limits

An agent that runs as your OS user can do much of what you can do on this Mac. The proxy keeps the key out of the agent's environment, arguments, and files. It does not make the key unreachable.

| What an agent running as you might reach | With it, the agent could | How this setup narrows it |
| --- | --- | --- |
| A saved `infisical` CLI login | Act in Infisical with all your rights, including changing where a service sends its key | `bin/setup` never needs one and warns if it finds one. Run `infisical logout` |
| The machine identity's client secret, in the keychain | Create sessions for the bundles it was granted, and so use (not read) those services without the dialog | Member role, only the bundles you grant. The keychain item trusts no app, so each read asks you ❓ |
| The proxy token, in the keychain | Start a proxy as this one | Readable without a prompt, so the proxy can start at login. Revoke or rotate it in the dashboard |
| The proxy's CA private key, in `~/.infisical/agent-vault` | Impersonate HTTPS sites to programs that trust that CA | Infisical recommends running the proxy apart from the agent. `infisical agent-vault run` also adds the CA to your login keychain |
| A running command's session token | Use that bundle's services until the session ends | One bundle, a time limit, revoked on exit, proxy on `127.0.0.1` only |
| The approval dialog | Click Allow with UI automation, if an app it controls has Accessibility access | Keep Accessibility access short. The keychain prompt is a second gate ❓ |
| The agent client's own login (Claude Code, Codex) | Everything that login allows | Outside the proxy entirely |
| An API that echoes request headers | Read the key in the response | Only the wiring test's echo service does this, with a dummy key |

❓ marks behavior that was not tested on a Mac: see the pull request's manual test list.

Not confirmed in the docs: whether a Member can read a stored service credential back. The access control page lists what Members can do, and viewing credentials is not on it. Admins can edit services, which is why the machine identity is a Member.

So the accurate claim is: **the agent and its command never receive the key.** Not: agents can never get secrets. For a real boundary, run the agent as another OS user, in a container, or in a VM, as [Infisical recommends](https://infisical.com/docs/documentation/platform/agent-vault/how-it-works#agent-environment).

## Per-command injection

`op run` (1Password) or `infisical run` reads keys from a vault and starts one command with them in its environment. Nothing is written to disk.

```bash
op run --env-file=app.env -- npm test     # app.env holds op:// references, not values
infisical run --env=dev -- npm test
```

The command can read the key, and so can any agent that runs it. Use it for commands you trust. `bin/setup` installs nothing for this choice. It prints the commands and records the choice.

## Undo

```bash
bin/setup --undo
```

That removes the rrstack block from your agent instructions, the login service and its start script, the two keychain items, and `~/.config/rrstack/setup.json`. It asks before each one. Backups stay in `~/.rrstack-backup`. Then:

- Skills: `bin/sync --uninstall`, and `claude plugin uninstall rrstack@rrstack` if you used the plugin.
- Infisical: revoke the proxy and the machine identity's client secret in the dashboard.

## Sources

Read on 2026-12-31, with `infisical` CLI 0.46.5 from npm. The flags `bin/setup` uses were checked against that CLI's `--help`.

| Page | Used for |
| --- | --- |
| [How Agent Vault works](https://infisical.com/docs/documentation/platform/agent-vault/how-it-works) | Sessions, the orchestrator, keeping the agent apart from your login |
| [Proxies](https://infisical.com/docs/documentation/platform/agent-vault/proxies) | Creating a proxy, `--listen-host`, traffic policy, the data directory |
| [Trust a proxy's certificate](https://infisical.com/docs/documentation/platform/agent-vault/certificate-trust) | CA variables, the macOS keychain, `--ca-fingerprint` |
| [Access control](https://infisical.com/docs/documentation/platform/agent-vault/access-control) | Admin and Member rights |
| [Sessions](https://infisical.com/docs/documentation/platform/agent-vault/sessions) | Time limits, revoking, access changes |
| [CLI reference](https://infisical.com/docs/cli/reference) | `agent-vault run`, `proxy`, `sessions create` and `revoke`, `login`, `logout` |
| [CLI install](https://infisical.com/docs/cli/install) | Install commands |

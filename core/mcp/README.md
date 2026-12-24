# MCP examples

These JSON files show the shape of an MCP client config. They are examples only.

- `bin/sync` does not link them into `~/.cursor/mcp.json`, Claude's `mcpServers`, or any other live config.
- The `rrstack` Claude Code plugin does not load them. A plugin only loads MCP servers from `.mcp.json` or the `mcpServers` manifest field, and this layer sets neither.
- Values are environment references (`${VAR}`) or 1Password references (`op://vault/item/field`). Do not replace them with raw tokens in this repository.

`op://` is not a secret by itself. It names a field in a 1Password vault. The client does not resolve it unless you wrap the process with `op run` or another injector that understands secret references. `${VAR}` means the variable is already in the environment of the client process.

Package names for MCP servers change. Treat the `command` and `args` as a pattern and check the server's current install instructions before you copy a block into a real config.

Copy the `mcpServers` entry you want into the client config on your machine, or into a private repo's `work/mcp/` or `personal/mcp/`. Resolve secrets there, outside this public repository.

Use the [mcp-server-design](../skills/mcp-server-design/SKILL.md) skill to build or audit an MCP server.

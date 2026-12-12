# MCP Dock helper

Ask your AI app to add an MCP server, and the helper does the work: it finds the server, sets it up in every AI app on this computer, checks that it connects, and can undo it.

> "Add the DeepWiki MCP server to my apps."
> "Is the GitHub server working?"
> "Remove Stripe from Cursor." · "Undo that."

## Install (once)

Needs Node.js 20 or later and Git.

```bash
git clone https://github.com/zachthasan-pixel/mcp-dock.git ~/.mcp-dock/mcp-dock
cd ~/.mcp-dock/mcp-dock/app/helper && npm ci
claude mcp add --scope user mcp-dock -- "$(command -v node)" "$HOME/.mcp-dock/mcp-dock/app/helper/src/server.js"
```

To update later: `cd ~/.mcp-dock/mcp-dock && git pull && cd app/helper && npm ci`.

From a downloaded zip instead: run `npm ci` in this folder, copy it to `~/.mcp-dock/helper`, and use `$HOME/.mcp-dock/helper/src/server.js` as the path.

For Codex: `codex mcp add mcp-dock -- "$(command -v node)" "$HOME/.mcp-dock/mcp-dock/app/helper/src/server.js"`.
For Claude Desktop, add the same command and path under Developer › Edit Config.

## What it can change

| App | How |
|---|---|
| Claude Code | `claude mcp add --scope user` (all projects) |
| Codex | `codex mcp add` (~/.codex/config.toml) |
| Cursor | Merges into ~/.cursor/mcp.json, keeping your other servers |
| Claude Desktop | Local servers: merges into its config file. Remote servers: tells you the Customize › Connectors steps. |
| VS Code | `code --add-mcp` (your user profile) |
| ChatGPT | Steps only: ChatGPT adds connectors on chatgpt.com |

## Safety

- **Plan first.** `plan_setup` changes nothing. The AI app shows you the plan; `apply_setup` runs it only with that plan's id, once.
- **Backups and undo.** Files are backed up to ~/.mcp-dock/backups before any change. `undo_last_change` restores them and removes servers the helper added. A history is kept in ~/.mcp-dock/history.json.
- **Your edits win.** If a file changed after the plan was made, the helper stops and asks for a new plan.
- **Your other settings stay.** In settings files it adds or removes only its own entry, keeping comments, other servers and any secrets already there. It never reads secrets out, and it refuses to write a new one.
- **No tokens.** The helper never asks for or handles a token. Servers that need one get a single line you run in your own terminal; it asks for the token without showing it.
- **Only three programs.** It runs only `claude`, `codex` and `code`, with an argument list and no shell.
- You still approve each server in your AI app. That check stays with you.

## Tools

`find_servers`, `check_apps`, `plan_setup` (also plans removals), `apply_setup`, `check_server`, `undo_last_change`.

## Development

`npm test` runs 23 tests with a fake home folder and fake app commands, including an end-to-end run over MCP. `npm run sync` copies the shared engine and catalog from `../source/src`; a test fails if the copies drift.

## License

MIT. See [LICENSE](../../LICENSE) and [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md).

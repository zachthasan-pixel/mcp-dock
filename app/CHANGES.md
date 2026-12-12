# MCP Dock 1.1 (12 December 2026)

## Simpler setup
- **Short start screen** on first visit: pick your AI app, then set up Microsoft Learn as a low-risk first server. Reopen it from Quick guide.
- **One-line commands** for Claude Code (`claude mcp add …`), Codex (`codex mcp add …`) and VS Code (`code --add-mcp …`). For Claude Code and Codex the command is now the main action, so no file editing is needed. Variables such as `${GITHUB_PAT_TOKEN}` stay literal, so the command and file hold the variable name, not a token. For Claude Code, choose **This project** (`--scope project`, the same .mcp.json as the Configuration tab) or **All projects** (`--scope user`). Servers that use a token variable stay on This project, where Claude Code fills in the variable.
- **New entries only** export in Config tools, so you add servers to your original file instead of replacing it.

## New: MCP Dock helper
- A local MCP server (`app/helper`) your AI app calls when you ask it to add, check, remove or undo an MCP server. It sets up Claude Code, Codex, Cursor, Claude Desktop and VS Code, shows a plan before any change, backs up files, checks the connection and never handles tokens. 18 tests, reviewed with Alibaba Open Code Review rules (1 high and 2 medium issues found and fixed test-first).

## All 15 audit findings fixed
| ID | Fix |
|----|-----|
| D01 | Redaction warning shown before any download. A separate **New entries only** file contains just the additions. |
| D02 | Choosing a file clears old output at once and disables Build while it reads. Errors name the rejected file and say what the input still holds. |
| D03 | Steps say: new file, paste all; existing file, use Merge. Configuration tab shows the destination path. No more “configuration below”. |
| D04 | Adding a custom server never changes the chosen app. Claude Desktop explains Connectors. ChatGPT users see why Config tools needs a file app. |
| D05 | “VS Code · editor-managed workspace” label, and a note on the Copilot CLI file and its `mcpServers` format. |
| D06 | ChatGPT: review tools, install, select with @. Claude Desktop: Continue and check sign-in. Claude Code: /mcp to sign in. Quick guide covers file and command routes. |
| D07 | Codex fields checked by type: env_http_headers values and bearer_token_env_var must be variable names; dates and other non-tables rejected; literal headers still screened. |
| D08 | Key patterns match only at word boundaries, so “task-management” passes. Name errors and key warnings are separate. Same checks for single and batch export. |
| D09 | Empty or invalid host name labels rejected. `type` is checked whenever present, including `false` and `0`. Loopback still allowed for editors. |
| D10 | Stripe, Notion and Sentry cautions (and local-server notes) appear above the main button and above batch downloads. |
| D11 | Quick guide button has a persistent accessible name at every width. |
| D12 | release.py uses explicit checks (works under `python -O`), builds to a temp file and publishes only after verification. |
| D13 | Idle bookmark uses #676F82 (5.03:1 on white). |
| D14 | Test server text in the dialog, Quick guide and READMEs says it contacts the provider from your browser without signing in, and that your browser still shares normal connection details such as your IP address. |
| D15 | “1 server shown” for a single result. |

Tests: 125 passing, up from 103 in 1.0 (22 new: 10 in `tests/fixes.test.js`, 2 in `tests/release.test.js`, 9 browser tests in `tests/ui.test.js`). The audit's `check-config.mjs` now gets the expected outcome for every observation, and `check-package.py` rejects the broken fixture in normal and optimized Python.

Reviewed before release with Alibaba Open Code Review rules and a five-round editorial audit. See REVIEW-1.1.md.

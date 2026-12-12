# MCP Dock

[![Tests](https://github.com/zachthasan-pixel/mcp-dock/actions/workflows/test.yml/badge.svg)](https://github.com/zachthasan-pixel/mcp-dock/actions/workflows/test.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Add MCP servers to your AI apps without hand-editing config files.

- **Browser app** (`app/MCP-Dock.html`): pick a server and an app, and it gives you the exact command, file or link. Runs entirely in your browser.
- **Helper** (`app/helper`): a local MCP server. Add it to Claude Code once, then ask in plain words, such as "add the DeepWiki MCP server to my apps". It shows a plan, waits for your yes, sets up Claude Code, Codex, Cursor, Claude Desktop and VS Code, checks the connection and can undo.

## Quick start

**Browser app:** open **[zachthasan-pixel.github.io/mcp-dock](https://zachthasan-pixel.github.io/mcp-dock/)**. Nothing to install, and nothing you paste leaves your browser. You can also download [app/MCP-Dock.html](app/MCP-Dock.html) and open it offline.

**Helper:** see [app/helper/README.md](app/helper/README.md#install-once). After a one-time install, ask Claude Code to "add the Microsoft Learn MCP server to my apps".

## Works with

Claude Code, Codex, Cursor, Claude Desktop and VS Code are set up automatically by the helper. ChatGPT and remote servers in Claude Desktop are added in each app's own settings screen, and MCP Dock gives you the exact steps.

## Safety

MCP Dock never asks for or handles tokens, keeps pasted files in your browser, shows a plan before changing anything, backs up every file and can undo. See [SECURITY.md](SECURITY.md).

## More

Start with [START-HERE.txt](START-HERE.txt). Details: [app/README.md](app/README.md) · [app/helper/README.md](app/helper/README.md) · [app/CHANGES.md](app/CHANGES.md).

## Tests

```bash
(cd app/source && npm ci && npm run build && npm test)   # browser app
(cd app/helper && npm ci && npm test)   # helper
```

## Contributing

Suggestions and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT, Copyright (c) 2026 Dr. Zahir Hasan. See [LICENSE](LICENSE). Third-party components and trademarks: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). MCP Dock is independent and not affiliated with the makers of the apps and servers it supports.

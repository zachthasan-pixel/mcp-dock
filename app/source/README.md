# MCP Dock 1.1

Open **MCP-Dock.html** in a modern browser. Opening it needs no installation, account or developer tools. Claude Code and Codex setup uses one terminal command. This is a local configuration utility. Your AI app handles the actual connection.

## First connection

On your first visit MCP Dock asks one question, which AI app you use, then offers Microsoft Learn as a low-risk first server (public documentation, no credentials). You can reopen this from **Quick guide**.

1. Pick your AI app, then **Set up Microsoft Learn**.
2. **Claude Code or Codex:** copy the one-line command and paste it into a terminal. The command adds the server, so you never edit a file by hand. For Claude Code, choose **This project** (run it in your project folder; it writes .mcp.json there and Claude Code asks you to approve the server) or **All projects** (run it anywhere; it is saved in ~/.claude.json). Servers that use a token variable can be added to one project only. The Configuration tab still has the file if you prefer.
3. **VS Code or Cursor:** choose **Open in VS Code** or **Open in Cursor**, check the details and approve the installation in the editor. If the editor stays closed, use the Configuration tab instead.
4. **ChatGPT or Claude Desktop:** choose **Copy server URL**, then choose **Open Claude Connectors** or **Open ChatGPT Plugins**. The steps cover sign-in and choosing the connector in a chat. Your plan or administrator must allow custom connections.
5. Ask for a Microsoft Learn guide to building a web app and check the tool used.

The optional **Test server** button contacts the selected provider from your browser without signing in. It requests the list of tools and does not run them. It does not install a server or use your credentials. Your browser still shares normal connection details, such as your IP address, with the provider. Browser network policy can prevent the check.

## Let your AI app do it

The **helper** folder has the MCP Dock helper. Add it to Claude Code once (see helper/README.md), then ask in plain words, such as "add the DeepWiki MCP server to my apps". It shows a plan, waits for your yes, sets up each installed app, checks the connection and can undo.

## Existing files and custom servers

- In **Config tools**, choose your AI app, paste a redacted configuration or start with an empty input, select servers and build the file. When you paste an existing file you get **New entries only** as well as the merged copy. Keep your original file. If you removed credentials or settings, copy only the new server entries into the original on your device. Never replace a working file with the redacted copy. Downloading never changes your current client configuration.
- The checker handles common JSON structures, VS Code workspace JSON with comments, and standard Codex TOML sections. It checks basic structure and duplicate names. It cannot validate every provider setting. JSON comments can move as entries are inserted. Convert inline TOML server tables to standard sections before merging. Inspect only files that you trust. Never load an unredacted configuration into MCP Dock. The secret check can miss things, so remove credentials yourself first.
- **Custom server** accepts a Streamable HTTP URL without queries, fragments or embedded credentials, or a local executable with one argument per line. It does not discover or run custom servers. Bearer token fields use environment variable names only. Set the actual value separately in the environment that starts the AI app. Custom server definitions last until you reload the tab. Export a file before reloading.
- Only theme, layout, catalog bookmarks, last app and whether you have seen the start screen are stored in this browser. No analytics. Outside links, optional checks and use of remote services require internet access. Test server works only for the built-in remote catalog. Your AI app asks you to approve each server and its permissions.
- The local Filesystem example needs Node.js 24+ with npx. Choose a dedicated, empty test folder with an absolute path. The Time example needs uv with uvx. Both examples fetch a pinned reference server when the client first launches them. Verify every executable and its dependencies, even for a read-only service. Windows clients may need an absolute path to the launcher, or the provider’s Windows instructions.
- VS Code exports use .vscode/mcp.json, the editor-managed workspace format with a `servers` map. The one-line `code --add-mcp` command adds to your VS Code user profile instead. The GitHub Copilot CLI reads ~/.copilot/mcp-config.json, which uses `mcpServers`; renaming a file does not convert it. Cursor uses ~/.cursor/mcp.json. Claude Code uses .mcp.json in a trusted project. Claude Desktop uses Developer settings for local configuration and Customize › Connectors for hosted servers. Codex uses ~/.codex/config.toml. On macOS, press Command + Shift + . to see hidden files and folders in Finder. On Windows, ~ refers to your user folder.

## Development

The source is in the **source** folder. With Node.js 24 and npm, run `npm ci`, `npm run build` and `npm test` there. Build first: `tests/ui.test.js` drives the built page in your installed Chrome through playwright-core (set `CHROME_PATH` if Chrome lives elsewhere) and skips itself when there is no build or no Chrome. The result is a self-contained `dist/index.html`. The footer **Source ZIP** link works only on a hosted copy. The local file needs no build step to run. The tests use synthetic inputs and mock transport responses, no credentials or live installs. `tests/fixes.test.js` covers the 12 December 2026 audit findings. `python3 release.py` packages `dist/MCP-Dock.zip` and fails safely, also under `python -O`.

### Open-source components on GitHub

- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) for MCP discovery and listing tools.
- [Microsoft JSONC parser](https://github.com/microsoft/node-jsonc-parser) for parsing and editing configurations.
- [smol-toml](https://github.com/squirrelchat/smol-toml) for Codex configuration.
- [MCP reference servers](https://github.com/modelcontextprotocol/servers) for the local examples. The reference servers are installed separately by the chosen client.
- [Inter](https://github.com/rsms/inter), [Lucide](https://github.com/lucide-icons/lucide), [Lobe Icons](https://github.com/lobehub/lobe-icons), [Devicon](https://github.com/devicons/devicon) and [Simple Icons](https://github.com/simple-icons/simple-icons) supply type and icons.

Open **About & licenses** for bundled notices. Marks are used to identify their products. Services, availability, terms and permissions are controlled by the respective providers. This project is independent of the listed vendors.


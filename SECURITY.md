# Security

MCP Dock changes the settings of AI apps on your computer, so security reports matter.

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's private reporting instead: open the **Security** tab of this repository and choose **Report a vulnerability**. Include what you did, what happened and which version you used.

## What MCP Dock is built to guarantee

- **No secrets.** Neither the browser app nor the helper asks for, stores or sends a token, password or API key. Servers that need a token get a line you run yourself, which reads the token without showing it.
- **Browser app stays local.** Pasted configuration files are checked in your browser and never uploaded. The only network request is the optional "Test server" check, sent from your browser straight to the server you chose.
- **Plan before change.** The helper changes nothing until a plan you have seen is applied. Each plan can be applied once.
- **Backups and undo.** The helper backs up every file before changing it and can reverse its last change. It stops if a file changed after the plan was made.
- **Narrow reach.** The helper runs only `claude`, `codex` and `code`, with an argument list and never through a shell.

A report that breaks any of these is in scope.

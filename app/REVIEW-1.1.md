# MCP Dock 1.1: code review and editorial audit (12 December 2026)

## Code review (Alibaba Open Code Review rules, delegation mode)
Open Code Review v1.14.9 picked the files and supplied Alibaba's rules for each file type; the review itself was done by hand against those rules. Base: version 1.0. Three passes, covering 7, 7 and 8 reviewable files (100% coverage). README, CHANGES, the lock file and the test files are outside OCR's scope, so the test files were reviewed by hand.

| # | Severity | Where | Finding | Outcome |
|---|---|---|---|---|
| R1 | High | engine.js command() | The Claude Code command used the default scope, where `${VAR}` header expansion is not documented, so a token-based server could fail to sign in. | Fixed: `--scope project`, which writes .mcp.json like the Configuration tab. Test added. |
| R2 | Medium (security) | engine.js screen() | The variable-name exemption skipped the credential check for any value under env_http_headers, including literal values. | Fixed: only real variable names are exempt. Test added. |
| R3 | Medium (tests) | release.py, UI | D12 and the UI fixes had no automated test. | Fixed: tests/release.test.js and 8 browser tests in tests/ui.test.js. |
| R4 | Medium | release.py | A missing dist/index.html caused a traceback. | Fixed: plain message. Test added. |
| R5 | High (found in the editorial audit) | main.js actions() | VS Code with a local server showed "Copy command" while the steps described the file. | Fixed: the command is the main action only for Claude Code and Codex. Test added. |
| R6 | Low | main.js, engine.js, style.css | A nested ternary, a hidden ".mcp-additions.json" file name, dead code, a missing privacy note. | Fixed. |

No XSS found: user input reaches the page only through the escape helpers. Final run: 124 tests pass, 0 fail, 0 skipped (121 at the end of the audit, plus 3 for the This project / All projects choice added afterwards).

## Editorial audit (repeat-until-clean loop)
Scope: START-HERE.txt, README.md, CHANGES.md and every user-facing string in the app (about 5,000 words). Each round used the same nine-point checklist (consistency, facts, docs against the app, repetition, voice, safety wording, mechanics, structure, parity). Every round started with a mechanical scan, and each round's reviewers had not made the fixes they checked.

| Round | High | Medium | Low | Result |
|---|---|---|---|---|
| 1 | 1 | about 30 | about 25 | All high and medium items fixed. Lows fixed where clearly better. |
| 2 | 1 | 5 | 9 | Fixed, including the VS Code bug R5. |
| 3 | 0 | 1 | 7 | Fixed. |
| 4 | 0 | 0 | 3 | Clean. Lows fixed. |
| 5 | 0 | 0 | 3 | Clean. Lows fixed. Audit ends. |

Main themes fixed: a stale test count; button and tab names that did not match the screen; notes shown as numbered steps; restart instructions given twice; privacy wording for Test server (it now says your IP address is shared); merge and redaction wording kept the same everywhere; "Claude" changed to "Claude Desktop" where the app is meant; US spelling.
Left as is, on purpose: the folder placeholder example; the message for single-word host names; quote style on one-word labels; the order of the token note on Cursor deep links.

## Helper (added after the audit)
Alibaba Open Code Review rules on 4 reviewable files (package.json, scripts/sync.js, src/core.js, src/server.js); tests reviewed by hand. Found and fixed test-first: a custom server name could inject shell code into the token line you run (high); a file edited after planning could be overwritten (medium); a linked settings file would be replaced by a copy (medium); a custom token server could fall back to GitHub's variable name (low). 17 tests pass. The editorial audit did not cover the helper's text.

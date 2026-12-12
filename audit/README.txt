MCP Dock 1.0.0  |  Editorial audit and code review
12 December 2026

Start with MCP-Dock-Audit.pdf. Open findings.csv in a spreadsheet to track
the 15 findings. Each row gives the affected area, evidence, a proposed
change and a retest. Start with D01. Do not overwrite a working configuration
with a redacted copy. Keep the original and transfer only the new entries.
No installation is needed to read the report.

Contents
--------
review.json records scope, revision, file coverage, limits and findings.
sources.json lists the publisher, title, topic and link for each reference.
replay.txt is the test output from the unpacked MCP Dock source.
config-results.json records actual behavior, expected behavior and 72 local
setup outcomes. File generation and URL handoff do not establish that a
provider was reachable or that an editor installed the server.
package-results.json compares an intact release with a disposable page
that lacks the application script. Only the disposable test used a broken
page. The distributed ZIP rebuilt byte for byte.
SHA256SUMS.txt covers every other file in this evidence bundle.

Alibaba Open Code Review
------------------------
The CLI selected 15 of 37 tracked files and resolved five rule groups.
ChatGPT assessed all 15 diffs under those rules. The 22 exclusions and
their reasons appear in preview.json. The only edited CLI field is the
local repository path, shortened to mcp-dock. rules.json preserves the
resolved rule groups. The code review and editorial findings overlap, so
the report counts each issue once. A separate Alibaba model did not run.

CLI used: @alibaba-group/open-code-review 1.14.9
Source: https://github.com/alibaba/open-code-review/tree/v1.14.9
See Alibaba-OCR-LICENSE.txt for the license covering the bundled rules.
The original Git checkout is needed only to repeat CLI selection. Set REV
to the commit recorded in review.json. From that checkout, run
  ocr delegate preview --format json --commit "$REV"
  ocr delegate rule --format json --commit "$REV" <selected paths>
Replace <selected paths> with the paths listed in reviewable_files.

Optional reproduction
---------------------
These scripts are for a trusted local copy of the original MCP-Dock.zip.
The product is distributed separately. Use a fresh folder. Extract
MCP-Dock.zip into a folder named app, and this bundle into a sibling
folder named audit. In macOS or Linux, start in the parent folder.
The audit used Node.js 24.24.0 and Python 3.12.16. npm ci downloads the
locked dependencies. The two example checks use synthetic local inputs.
The Python check copies source files into a temporary folder and runs
that copy of the release script. It does not change the release.

  cd app/source
  npm ci
  npm test
  cd ../..
  node audit/check-config.mjs app/source
  python3 audit/check-package.py app/source app/MCP-Dock.html

Compare the last two outputs with the two results JSON files. Compression
libraries can change ZIP bytes. The important D12 observation is that the
intact package passed, while a missing script failed in ordinary Python
and passed when Python was started with -O. The evidence files capture
the audited version's behavior, so a corrected build should differ.

Manual checks to repeat
-----------------------
D01  Use a disposable Cursor file with a blank Authorization field. Add
     Notion and inspect the downloaded file. Leave the original intact.
D02  Build a Notion file and open a text file over 800,000 bytes. Inspect
     the success indicator and see whether the old download is still active.
D04  Choose Claude Desktop, then add a custom remote endpoint. Check which
     client appears in Config tools. No live connection is needed.
D10  Choose Stripe in VS Code. Check whether the permission warning is
     visible beside the action before opening Setup steps.
D11  Inspect the Quick guide button in Chrome's accessibility tree at
     widths of 360 and 860 CSS pixels. Check its accessible name.
D15  Search for Stripe. Compare the live announcement with the card count.

The report gives a verification step for every issue. No real credentials
are needed to reproduce these examples. Never paste live keys or tokens.

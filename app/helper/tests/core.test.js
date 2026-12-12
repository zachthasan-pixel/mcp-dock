import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHelper} from '../src/core.js';

// A fake machine: temp home folder, fake CLIs that record calls and update fake config files.
function machine({cli = ['claude', 'codex'], desktop = true, cursor = true} = {}) {
  const home = mkdtempSync(join(tmpdir(), 'dock-home-'));
  const calls = [];
  const claudeJson = join(home, '.claude.json'), codexToml = join(home, '.codex/config.toml');
  if (desktop) mkdirSync(join(home, 'Library/Application Support/Claude'), {recursive: true});
  if (cursor) mkdirSync(join(home, '.cursor'), {recursive: true});
  const run = async (program, args) => {
    calls.push([program, ...args]);
    if (!cli.includes(program)) return {code: 127, stdout: '', stderr: 'not found'};
    if (args[0] === '--version') return {code: 0, stdout: program + ' 1.0', stderr: ''};
    if (program === 'claude' && args[1] === 'add') {
      const cfg = existsSync(claudeJson) ? JSON.parse(readFileSync(claudeJson, 'utf8')) : {};
      const at = args.indexOf('--transport');
      const id = at > -1 ? args[at + 2] : args[args.indexOf('--scope') + 2];
      (cfg.mcpServers ??= {})[id] = at > -1 ? {type: 'http', url: args[at + 3]} : {command: args[args.indexOf('--') + 1]};
      writeFileSync(claudeJson, JSON.stringify(cfg));
      return {code: 0, stdout: 'Added', stderr: ''};
    }
    if (program === 'claude' && args[1] === 'remove') {
      const cfg = JSON.parse(readFileSync(claudeJson, 'utf8')); delete cfg.mcpServers[args.at(-1)];
      writeFileSync(claudeJson, JSON.stringify(cfg)); return {code: 0, stdout: 'Removed', stderr: ''};
    }
    if (program === 'claude' && args[1] === 'get') {
      const cfg = existsSync(claudeJson) ? JSON.parse(readFileSync(claudeJson, 'utf8')) : {};
      return cfg.mcpServers?.[args[2]] ? {code: 0, stdout: 'Status: ✔ Connected', stderr: ''} : {code: 1, stdout: '', stderr: 'No MCP server'};
    }
    if (program === 'codex' && args[1] === 'add') {
      mkdirSync(join(home, '.codex'), {recursive: true});
      const prev = existsSync(codexToml) ? readFileSync(codexToml, 'utf8') : '';
      writeFileSync(codexToml, prev + `\n[mcp_servers.${args[2]}]\nurl = "${args[args.indexOf('--url') + 1]}"\n`);
      return {code: 0, stdout: 'Added', stderr: ''};
    }
    if (program === 'codex' && args[1] === 'remove') {
      writeFileSync(codexToml, readFileSync(codexToml, 'utf8').replace(new RegExp(`\\n\\[mcp_servers\\.${args[2]}\\][^\\[]*`), ''));
      return {code: 0, stdout: 'Removed', stderr: ''};
    }
    return {code: 0, stdout: '', stderr: ''};
  };
  const probe = async url => ({state: 'ok', tools: ['t1'], url});
  return {home, calls, claudeJson, codexToml, helper: createHelper({home, run, probe, platform: 'darwin'})};
}

test('finds catalog servers by name or id', () => {
  const {helper} = machine();
  assert.equal(helper.find('deepwiki')[0].id, 'deepwiki');
  assert.equal(helper.find('Microsoft')[0].id, 'microsoft-learn');
  assert.equal(helper.find('').length, 12);
});

test('detects installed AI apps', async () => {
  const {helper} = machine({cli: ['claude'], cursor: false});
  const apps = Object.fromEntries((await helper.detect()).map(a => [a.id, a.installed]));
  assert.deepEqual(apps, {code: true, codex: false, claude: true, cursor: false, vscode: false, chatgpt: false});
});

test('plan for a no-sign-in remote server covers every installed app and changes nothing', async () => {
  const {helper, home, calls} = machine();
  const plan = await helper.plan({server: 'deepwiki'});
  const by = Object.fromEntries(plan.steps.map(s => [s.app, s]));
  assert.deepEqual(by.code.args, ['mcp', 'add', '--scope', 'user', '--transport', 'http', 'deepwiki', 'https://mcp.deepwiki.com/mcp']);
  assert.equal(by.codex.kind, 'command');
  assert.equal(by.claude.kind, 'manual');            // remote servers go through Customize › Connectors
  assert.match(by.claude.text, /Customize › Connectors/);
  assert.equal(by.cursor.kind, 'file');
  assert.match(by.cursor.path, /\.cursor\/mcp\.json$/);
  assert.ok(plan.id && plan.summary.includes('DeepWiki'));
  assert.ok(!calls.some(c => c[1] === 'mcp' && c[2] === 'add'), 'planning must not run add commands');
  assert.equal(existsSync(join(home, '.cursor/mcp.json')), false, 'planning must not write files');
});

test('apply runs the plan, backs up files, and verifies', async () => {
  const {helper, home, claudeJson, codexToml} = machine();
  writeFileSync(join(home, '.cursor/mcp.json'), JSON.stringify({mcpServers: {mine: {url: 'https://example.org/mcp'}}}, null, 2));
  const plan = await helper.plan({server: 'deepwiki'});
  const result = await helper.apply(plan.id);
  assert.equal(JSON.parse(readFileSync(claudeJson, 'utf8')).mcpServers.deepwiki.url, 'https://mcp.deepwiki.com/mcp');
  assert.match(readFileSync(codexToml, 'utf8'), /\[mcp_servers\.deepwiki\]/);
  const cursor = JSON.parse(readFileSync(join(home, '.cursor/mcp.json'), 'utf8'));
  assert.deepEqual(Object.keys(cursor.mcpServers), ['mine', 'deepwiki'], 'existing servers are kept');
  const backups = readdirSync(join(home, '.mcp-dock/backups'));
  assert.equal(backups.length, 1);
  assert.ok(result.results.every(r => ['done', 'manual'].includes(r.status)), JSON.stringify(result.results));
  assert.ok(result.checks.find(c => c.app === 'code').ok);
  assert.ok(result.changeId);
});

test('a plan id works once, and unknown ids are refused', async () => {
  const {helper} = machine();
  const plan = await helper.plan({server: 'deepwiki', apps: ['code']});
  await helper.apply(plan.id);
  await assert.rejects(helper.apply(plan.id), /plan/i);
  await assert.rejects(helper.apply('nope'), /plan/i);
});

test('already-added servers are skipped, not overwritten', async () => {
  const {helper, claudeJson} = machine();
  writeFileSync(claudeJson, JSON.stringify({mcpServers: {deepwiki: {type: 'http', url: 'https://mcp.deepwiki.com/mcp'}}}));
  const plan = await helper.plan({server: 'deepwiki', apps: ['code']});
  assert.equal(plan.steps[0].kind, 'skip');
  assert.match(plan.steps[0].text, /already/);
});

test('undo reverses the last change', async () => {
  const {helper, home, claudeJson} = machine();
  const plan = await helper.plan({server: 'deepwiki', apps: ['code', 'cursor']});
  await helper.apply(plan.id);
  const undone = await helper.undo();
  assert.equal(JSON.parse(readFileSync(claudeJson, 'utf8')).mcpServers.deepwiki, undefined);
  assert.equal(existsSync(join(home, '.cursor/mcp.json')), false, 'a file the helper created is removed again');
  assert.ok(undone.results.every(r => r.status === 'done'));
  await assert.rejects(helper.undo(), /nothing to undo/i);
});

test('token servers never pass a token through the helper', async () => {
  const {helper} = machine();
  const plan = await helper.plan({server: 'github', apps: ['code', 'codex']});
  const code = plan.steps.find(s => s.app === 'code'), codex = plan.steps.find(s => s.app === 'codex');
  assert.equal(code.kind, 'user');                    // you run one secure line yourself
  assert.match(code.command, /read -rs/);
  assert.doesNotMatch(JSON.stringify(plan), /ghp_|github_pat_/);
  assert.equal(codex.kind, 'command');                // Codex stores only the variable name
  assert.ok(codex.args.includes('--bearer-token-env-var'));
  assert.match(codex.text, /GITHUB_PAT_TOKEN/);
});

test('custom servers are validated', async () => {
  const {helper} = machine();
  const plan = await helper.plan({url: 'https://gitmcp.io/modelcontextprotocol/typescript-sdk', name: 'TS SDK docs', apps: ['code']});
  assert.deepEqual(plan.steps[0].args.slice(-2), ['ts-sdk-docs', 'https://gitmcp.io/modelcontextprotocol/typescript-sdk']);
  await assert.rejects(helper.plan({url: 'http://example.org/mcp', name: 'x', apps: ['code']}), /HTTPS/i);
  await assert.rejects(helper.plan({url: 'https://user:pw@example.org/mcp', name: 'x', apps: ['code']}));
  await assert.rejects(helper.plan({server: 'no-such-server'}), /not in the catalog/i);
});

test('local servers go into Claude Desktop config with a backup', async () => {
  const {helper, home} = machine();
  const cfg = join(home, 'Library/Application Support/Claude/claude_desktop_config.json');
  writeFileSync(cfg, JSON.stringify({mcpServers: {}, preferences: {x: 1}}));
  const plan = await helper.plan({server: 'time', apps: ['claude']});
  assert.equal(plan.steps[0].kind, 'file');
  await helper.apply(plan.id);
  const after = JSON.parse(readFileSync(cfg, 'utf8'));
  assert.equal(after.mcpServers.time.command, 'uvx');
  assert.deepEqual(after.preferences, {x: 1}, 'other settings are kept');
});

test('removal plans undo an earlier setup', async () => {
  const {helper, claudeJson} = machine();
  await helper.apply((await helper.plan({server: 'deepwiki', apps: ['code']})).id);
  const plan = await helper.plan({server: 'deepwiki', apps: ['code'], remove: true});
  assert.deepEqual(plan.steps[0].args, ['mcp', 'remove', '--scope', 'user', 'deepwiki']);
  await helper.apply(plan.id);
  assert.equal(JSON.parse(readFileSync(claudeJson, 'utf8')).mcpServers.deepwiki, undefined);
});

test('the shared engine is an exact copy of the browser app', () => {
  for (const f of ['engine.js', 'recipes.js'])
    assert.equal(readFileSync(new URL('../src/shared/' + f, import.meta.url), 'utf8'), readFileSync(new URL('../../source/src/' + f, import.meta.url), 'utf8'), f);
});

test('Review: a custom token server name can never inject shell code into the line you run', async () => {
  const {helper} = machine();
  const plan = await helper.plan({url: 'https://mcp.example.org/mcp', name: 'Docs $(touch /tmp/pwned) "x"', auth: 'token', token_variable: 'DOCS_TOKEN', apps: ['code']});
  const line = plan.steps[0].command;
  assert.doesNotMatch(line, /\$\(|`|"x"/);
  assert.match(line, /read -rs "DOCS_TOKEN\?docs-touch-tmp-pwned-x token: "/);
});

test('Review: a custom token server must name its variable', async () => {
  const {helper} = machine();
  await assert.rejects(helper.plan({url: 'https://mcp.example.org/mcp', name: 'Docs', auth: 'token', apps: ['code']}), /variable/i);
});

test('Review: a file changed after planning is not overwritten', async () => {
  const {helper, home} = machine();
  const f = join(home, '.cursor/mcp.json');
  writeFileSync(f, JSON.stringify({mcpServers: {}}));
  const plan = await helper.plan({server: 'deepwiki', apps: ['cursor']});
  writeFileSync(f, JSON.stringify({mcpServers: {edited: {url: 'https://example.org/mcp'}}}));
  const r = await helper.apply(plan.id);
  assert.equal(r.results[0].status, 'failed');
  assert.match(r.results[0].text, /changed since/);
  assert.ok(JSON.parse(readFileSync(f, 'utf8')).mcpServers.edited, 'your edit is kept');
});

test('Review: a linked settings file stays a link', async () => {
  const {symlinkSync, lstatSync} = await import('node:fs');
  const {helper, home} = machine();
  const real = join(home, 'dotfiles-mcp.json');
  writeFileSync(real, JSON.stringify({mcpServers: {}}));
  symlinkSync(real, join(home, '.cursor/mcp.json'));
  await helper.apply((await helper.plan({server: 'deepwiki', apps: ['cursor']})).id);
  assert.ok(lstatSync(join(home, '.cursor/mcp.json')).isSymbolicLink());
  assert.ok(JSON.parse(readFileSync(real, 'utf8')).mcpServers.deepwiki);
});

test('ChatGPT steps match the real screens (Plugins › Add › Add custom MCP server, then Connect)', async () => {
  const {helper} = machine();
  const plan = await helper.plan({server: 'microsoft-learn', apps: ['chatgpt']});
  assert.match(plan.steps[0].text, /Plugins, choose Add, then “Add custom MCP server”/);
  assert.match(plan.steps[0].text, /Connect/);
});

test('Local settings files that already hold secrets can still get a new server, and the secrets stay untouched', async () => {
  const {helper, home} = machine();
  const cfg = join(home, 'Library/Application Support/Claude/claude_desktop_config.json');
  const original = JSON.stringify({mcpServers: {vault: {command: 'npx', args: ['vault-mcp'], env: {BW_CLIENTSECRET: 'existing-secret-value-123'}}}, preferences: {x: 1}}, null, 2);
  writeFileSync(cfg, original);
  const plan = await helper.plan({server: 'time', apps: ['claude']});
  assert.equal(plan.steps[0].kind, 'file', plan.steps[0].text);
  assert.doesNotMatch(JSON.stringify(plan), /existing-secret-value-123/, 'the plan never repeats a secret');
  const r = await helper.apply(plan.id);
  assert.equal(r.results[0].status, 'done', r.results[0].text);
  const after = JSON.parse(readFileSync(cfg, 'utf8'));
  assert.equal(after.mcpServers.vault.env.BW_CLIENTSECRET, 'existing-secret-value-123');
  assert.equal(after.mcpServers.time.command, 'uvx');
  assert.deepEqual(after.preferences, {x: 1});
  assert.doesNotMatch(JSON.stringify(r), /existing-secret-value-123/, 'the result never repeats a secret');
});

test('Comments and other servers in a Cursor settings file are kept when a server is added', async () => {
  const {helper, home} = machine();
  const f = join(home, '.cursor/mcp.json');
  writeFileSync(f, '{\n  // my servers\n  "mcpServers": {\n    "mine": {"url": "https://example.org/mcp"}\n  }\n}\n');
  await helper.apply((await helper.plan({server: 'deepwiki', apps: ['cursor']})).id);
  const text = readFileSync(f, 'utf8');
  assert.match(text, /\/\/ my servers/);
  const {parse} = await import('jsonc-parser');
  assert.deepEqual(parse(text).mcpServers.mine, {url: 'https://example.org/mcp'});
  assert.match(text, /"deepwiki"/);
});

test('A broken settings file is never rewritten', async () => {
  const {helper, home} = machine();
  const f = join(home, '.cursor/mcp.json');
  writeFileSync(f, '{"mcpServers": {"mine": ');
  const plan = await helper.plan({server: 'deepwiki', apps: ['cursor']});
  assert.equal(plan.steps[0].kind, 'skip');
  assert.match(plan.steps[0].text, /could not be read|not valid/i);
  assert.equal(readFileSync(f, 'utf8'), '{"mcpServers": {"mine": ');
});

test('A new server that carries a secret is still refused', async () => {
  const {helper} = machine();
  await assert.rejects(helper.plan({command: 'node', args: ['server.js', '--token=abc123secret'], name: 'leaky', apps: ['claude']}), /secret/i);
});

test('Review: a settings file whose server list is not an object is left alone', async () => {
  const {helper, home} = machine();
  const f = join(home, '.cursor/mcp.json');
  writeFileSync(f, '{"mcpServers": []}');
  const plan = await helper.plan({server: 'deepwiki', apps: ['cursor']});
  assert.equal(plan.steps[0].kind, 'skip');
  assert.match(plan.steps[0].text, /mcpServers/);
  assert.equal(readFileSync(f, 'utf8'), '{"mcpServers": []}');
});

// Regression tests for the 12 December 2026 audit findings and the one-line command path.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/recipes.js';
import {setup, combine, additions, inspect, checkUrl, checkId, command, quote, apps} from '../src/engine.js';

const recipe = id => globalThis.RECIPES.find(s => s.id === id);
const codex = extra => '[mcp_servers.notes]\nurl = "https://example.org/mcp"\n' + extra + '\n';

test('D01 additions contain only the new entries, never the redacted ones', () => {
  const redacted = JSON.stringify({mcpServers:{notes:{url:'https://example.org/mcp',headers:{Authorization:''}}}});
  const items = [{s:recipe('notion'),folder:''}];
  const merged = JSON.parse(combine(redacted,'cursor',items));
  assert.deepEqual(Object.keys(merged.mcpServers), ['notes','notion']);
  const add = JSON.parse(additions('cursor',items));
  assert.deepEqual(Object.keys(add.mcpServers), ['notion']);
  assert.ok(!JSON.stringify(add).includes('Authorization'));
});

test('D05 VS Code carries the editor-managed workspace label', () => {
  assert.match(apps.vscode.label, /editor-managed workspace/);
});

test('D07 Codex fields are validated by type', () => {
  assert.deepEqual(inspect(codex('env_http_headers = { Authorization = "NOTES_AUTH" }'),'codex').names, ['notes']);
  assert.deepEqual(inspect(codex('bearer_token_env_var = "NOTES_TOKEN"'),'codex').names, ['notes']);
  assert.throws(() => inspect(codex('bearer_token_env_var = 324'),'codex'), /variable name/);
  assert.throws(() => inspect(codex('bearer_token_env_var = ""'),'codex'), /variable name/);
  assert.throws(() => inspect(codex('http_headers = 1979-05-27'),'codex'), /object/);
  assert.throws(() => inspect(codex('env_http_headers = { Authorization = "not a name" }'),'codex'), /variable name|credential/);
  assert.throws(() => inspect(codex('http_headers = { Authorization = "Bearer abcdefghijkl" }'),'codex'), /secret|credential/i);
});

test('D08 ordinary words are not mistaken for keys, in single and batch builds', () => {
  const s = {id:'task-management',name:'Task Management',custom:true,transport:'http',auth:'none',url:'https://example.org/mcp'};
  checkId('task-management');
  for (const id of ['vscode','cursor','claude','code','codex']) {
    const folder = '/Users/demo/task-management';
    setup(recipe('filesystem'), id, folder);
    assert.ok(combine('', id, [{s:recipe('filesystem'),folder}]).includes('task-management'));
    if (id !== 'claude') assert.ok(combine('', id, [{s,folder:''}]).includes('task-management'));
  }
  assert.throws(() => checkId('sk-abcdefghijklmnop'), /access key/);
  assert.throws(() => inspect('{"mcpServers":{"a":{"url":"https://example.org/mcp","x":"ghp_abcdefghijklmnop1234"}}}','cursor'), /secret/i);
});

test('D09 malformed hosts and non-string transport types are rejected', () => {
  for (const url of ['https://docs..org/mcp','https://.example.org/mcp','https://-bad.example.org/mcp','https://example/mcp'])
    assert.throws(() => checkUrl(url), /host name|server address/i, url);
  checkUrl('https://docs.example.org/mcp');
  checkUrl('http://localhost:3000/mcp');
  checkUrl('http://127.0.0.1:8080/mcp');
  for (const type of [false, 0, ''])
    assert.throws(() => inspect(JSON.stringify({mcpServers:{a:{url:'https://example.org/mcp',type}}}),'cursor'), /transport/);
});

test('One-line commands keep variables literal and quote paths', () => {
  const gh = command(recipe('github'),'code');
  assert.equal(gh.text, "claude mcp add --scope project --transport http github https://api.githubcopilot.com/mcp/ --header 'Authorization: Bearer ${GITHUB_PAT_TOKEN}'");
  assert.equal(command(recipe('github'),'codex').text, 'codex mcp add github --url https://api.githubcopilot.com/mcp/ --bearer-token-env-var GITHUB_PAT_TOKEN');
  const fs = command(recipe('filesystem'),'code',"/Users/me/Jo's files");
  assert.ok(fs.text.endsWith("'/Users/me/Jo'\\''s files'"));
  assert.equal(quote("it's"), "'it'\\''s'");
  const vs = command(recipe('notion'),'vscode').text;
  assert.deepEqual(JSON.parse(vs.slice("code --add-mcp '".length,-1)), {name:'notion',type:'http',url:'https://mcp.notion.com/mcp'});
  for (const id of ['cursor','chatgpt','claude']) assert.equal(command(recipe('notion'),id), null);
});

test('Review: a name-field exemption never hides a literal credential', () => {
  // Only real variable names are exempt from the key-name credential check.
  assert.throws(() => inspect('[mcp_servers.notes]\nurl = "https://example.org/mcp"\n[mcp_servers.notes.env_http_headers]\nAuthorization = "Basic dXNlcjpwYXNz"\n','codex'), /credential|variable name/i);
  assert.throws(() => inspect(JSON.stringify({mcpServers:{a:{url:'https://example.org/mcp'}},env_http_headers:{authorization:'Basic dXNlcjpwYXNz'}}),'cursor'), /credential/i);
});

test('Review: Claude Code command writes the project .mcp.json, where ${VAR} expansion is documented', () => {
  const gh = command(recipe('github'),'code');
  assert.match(gh.text, /^claude mcp add --scope project --transport http github /);
  assert.match(gh.where, /\.mcp\.json/);
  assert.match(command(recipe('time'),'code').text, /^claude mcp add --scope project time -- uvx /);
});

test('Claude Code can add a server for all projects (user scope)', () => {
  const dw = command(recipe('deepwiki'),'code','','user');
  assert.equal(dw.text, 'claude mcp add --scope user --transport http deepwiki https://mcp.deepwiki.com/mcp');
  assert.equal(dw.scope, 'user');
  assert.equal(dw.userOk, true);
  assert.match(dw.where, /all your projects/);
  assert.match(command(recipe('time'),'code','','user').text, /^claude mcp add --scope user time -- uvx /);
  assert.equal(command(recipe('deepwiki'),'code').scope, 'project');
});

test('A token-variable server stays project-scoped, where ${VAR} expansion is documented', () => {
  const gh = command(recipe('github'),'code','','user');
  assert.equal(gh.userOk, false);
  assert.equal(gh.scope, 'project');
  assert.match(gh.text, /^claude mcp add --scope project /);
});

test('ChatGPT steps name the Add button and the Connect step', async () => {
  const {readFileSync} = await import('node:fs');
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /open Plugins and choose Add, then “Add custom MCP server”/);
  assert.doesNotMatch(src, /choose “\+”, then “Add custom MCP server”/);
  assert.match(src, /choose Connect/);
});

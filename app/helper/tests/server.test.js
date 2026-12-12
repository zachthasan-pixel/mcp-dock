// End-to-end over MCP: start the real helper on stdio with a fake home and fake CLIs, then call its tools.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, chmodSync, readFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';

test('the helper works end to end over MCP', async () => {
  const home = mkdtempSync(join(tmpdir(), 'dock-e2e-'));
  const bin = join(home, 'bin'); mkdirSync(bin);
  // Fake claude: logs calls and answers "Connected" for get.
  writeFileSync(join(bin, 'claude'), `#!/bin/sh\necho "$@" >> "${home}/claude.log"\ncase "$2" in get) echo "Status: ✔ Connected";; esac\nexit 0\n`);
  chmodSync(join(bin, 'claude'), 0o755);
  const transport = new StdioClientTransport({command: process.execPath, args: [fileURLToPath(new URL('../src/server.js', import.meta.url))],
    env: {HOME: home, PATH: bin + ':/usr/bin:/bin'}});
  const client = new Client({name: 'e2e', version: '1'});
  await client.connect(transport);
  const names = (await client.listTools()).tools.map(t => t.name).sort();
  assert.deepEqual(names, ['apply_setup', 'check_apps', 'check_server', 'find_servers', 'plan_setup', 'undo_last_change']);
  const call = async (name, args = {}) => { const r = await client.callTool({name, arguments: args}); return {err: r.isError, body: r.content[0].text}; };
  const apps = JSON.parse((await call('check_apps')).body);
  assert.equal(apps.find(a => a.id === 'code').installed, true);
  const plan = JSON.parse((await call('plan_setup', {server: 'microsoft-learn', apps: ['code']})).body);
  assert.match(plan.summary, /claude mcp add --scope user --transport http microsoft-learn/);
  assert.equal(existsSync(join(home, 'claude.log')), true);   // only --version so far
  assert.doesNotMatch(readFileSync(join(home, 'claude.log'), 'utf8'), /mcp add/);
  const applied = JSON.parse((await call('apply_setup', {plan_id: plan.plan_id})).body);
  assert.equal(applied.results[0].status, 'done');
  assert.match(readFileSync(join(home, 'claude.log'), 'utf8'), /mcp add --scope user --transport http microsoft-learn https:\/\/learn\.microsoft\.com\/api\/mcp/);
  const again = await call('apply_setup', {plan_id: plan.plan_id});
  assert.equal(again.err, true);
  const bad = await call('plan_setup', {url: 'http://example.org/mcp', name: 'x', apps: ['code']});
  assert.equal(bad.err, true);
  await client.close();
});

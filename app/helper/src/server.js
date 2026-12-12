#!/usr/bin/env node
// MCP Dock helper: a local MCP server your AI app calls when you ask it to add, check or remove an MCP server.
import {execFile} from 'node:child_process';
import {homedir} from 'node:os';
import {delimiter, join} from 'node:path';
import {McpServer} from '@modelcontextprotocol/server';
import {StdioServerTransport} from '@modelcontextprotocol/server/stdio';
import {Client, StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import * as z from 'zod';
import {createHelper} from './core.js';

const home = homedir();
// AI apps often start helpers with a short PATH, so add the usual install folders for claude, codex and code.
const PATH = [process.env.PATH, join(home, '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin',
  '/Applications/Visual Studio Code.app/Contents/Resources/app/bin'].filter(Boolean).join(delimiter);

// Programs run directly with an argument list, never through a shell.
const run = (program, args) => new Promise(resolve => {
  if (!['claude', 'codex', 'code'].includes(program)) return resolve({code: 126, stdout: '', stderr: 'program not allowed'});
  execFile(program, args, {env: {...process.env, PATH}, timeout: 60000, maxBuffer: 1 << 20}, (err, stdout, stderr) =>
    resolve({code: err ? (typeof err.code === 'number' ? err.code : 127) : 0, stdout: String(stdout), stderr: String(stderr || err?.message || '')}));
});

// Anonymous tool listing over Streamable HTTP, the same check as the app's Test server button.
async function probe(url) {
  const client = new Client({name: 'mcp-dock-helper-check', version: '0.1.0'});
  const signal = AbortSignal.timeout(15000);
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(url), {requestInit: {signal}}));
    const {tools} = await client.listTools(undefined, {signal});
    return {state: 'ok', tools: tools.map(t => t.name)};
  } catch (e) {
    return {state: 'error', message: String(e.message || e).slice(0, 200)};
  } finally { await client.close().catch(() => {}); }
}

const helper = createHelper({home, run, probe});
const text = value => ({content: [{type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2)}]});
const guard = fn => async args => { try { return await fn(args); } catch (e) { return {...text(e.message), isError: true}; } };
const appIds = z.array(z.enum(['code', 'codex', 'claude', 'cursor', 'vscode', 'chatgpt'])).optional()
  .describe('Apps to change: code (Claude Code), codex, claude (Claude Desktop), cursor, vscode, chatgpt. Leave out to use every installed app.');
const target = {
  server: z.string().optional().describe('A catalog server id or name, such as deepwiki or github.'),
  url: z.string().optional().describe('For a custom remote server: its public HTTPS MCP address.'),
  command: z.string().optional().describe('For a custom local server: the program to run.'),
  args: z.array(z.string()).optional().describe('For a custom local server: one argument per item.'),
  name: z.string().optional().describe('For a custom server: a short name.'),
  auth: z.enum(['none', 'oauth', 'token']).optional().describe('For a custom remote server: how it signs in.'),
  token_variable: z.string().optional().describe('For a token server: the environment variable NAME only, never the token.'),
  folder: z.string().optional().describe('For servers that need a folder (Filesystem): an absolute path.'),
};

const server = new McpServer({name: 'mcp-dock-helper', version: '0.1.0'}, {
  instructions: [
    'MCP Dock helper adds, checks and removes MCP servers in the AI apps on this computer.',
    'Always call plan_setup first, show the person the plan in plain words, and wait for a clear yes before calling apply_setup with that plan_id.',
    'Never ask the person to paste a token, password or API key into the chat. Token servers return a line the person runs in their own terminal.',
    'After apply_setup, report each app’s result and the connection checks, and mention that the app may ask them to approve the server.',
  ].join(' '),
});

server.registerTool('find_servers', {
  title: 'Find MCP servers',
  description: 'Search the MCP Dock catalog of known servers (GitHub, DeepWiki, Notion, Stripe, Microsoft Learn and more).',
  inputSchema: z.object({query: z.string().optional().describe('Words to search for; leave empty to list all.')}),
  annotations: {readOnlyHint: true, openWorldHint: false},
}, guard(async ({query}) => text(helper.find(query))));

server.registerTool('check_apps', {
  title: 'Check installed AI apps',
  description: 'List which AI apps are installed on this computer and can be set up automatically.',
  inputSchema: z.object({}),
  annotations: {readOnlyHint: true, openWorldHint: false},
}, guard(async () => text(await helper.detect())));

server.registerTool('plan_setup', {
  title: 'Plan an MCP server setup',
  description: 'Work out exactly what would change to add (or, with remove: true, remove) a server in each AI app. Changes nothing. Show the summary to the person before applying.',
  inputSchema: z.object({...target, apps: appIds, remove: z.boolean().optional().describe('Plan a removal instead of a setup.')}),
  annotations: {readOnlyHint: true, openWorldHint: false},
}, guard(async args => { const p = await helper.plan(args); return text({plan_id: p.id, summary: p.summary, steps: p.steps}); }));

server.registerTool('apply_setup', {
  title: 'Apply a planned setup',
  description: 'Carry out a plan from plan_setup after the person has agreed to it. Backs up files, runs the app commands, then checks the connection. Each plan can be applied once.',
  inputSchema: z.object({plan_id: z.string().describe('The plan_id from plan_setup.')}),
  annotations: {readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true},
}, guard(async ({plan_id}) => text(await helper.apply(plan_id))));

server.registerTool('check_server', {
  title: 'Check a server',
  description: 'Check whether a server is set up in each AI app and whether it answers.',
  inputSchema: z.object({...target, apps: appIds}),
  annotations: {readOnlyHint: true, openWorldHint: true},
}, guard(async args => text(await helper.check(args))));

server.registerTool('undo_last_change', {
  title: 'Undo the last change',
  description: 'Reverse the most recent change the helper made: restores backed-up files and removes servers it added.',
  inputSchema: z.object({}),
  annotations: {readOnlyHint: false, destructiveHint: true, openWorldHint: false},
}, guard(async () => text(await helper.undo())));

await server.connect(new StdioServerTransport());

// MCP Dock helper core: plans and applies MCP server setups in the AI apps on this computer.
// Every change is planned first, applied only by plan id, backed up, verified, and can be undone.
// Tokens never pass through the helper: token servers get a one-line command the person runs.
import {existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, copyFileSync, rmSync, realpathSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {modify, applyEdits, parse as parseJSONC} from 'jsonc-parser';
import {parse as readTOML} from 'smol-toml';
import './shared/recipes.js';
import {apps, setup, checkUrl, checkId, checkLocal, quote} from './shared/engine.js';

const ORDER = ['code', 'codex', 'claude', 'cursor', 'vscode', 'chatgpt'];
const fail = m => { throw new Error(m); };
const catalog = () => globalThis.RECIPES;

export function createHelper({home, run, probe, platform = process.platform}) {
  const plans = new Map();
  const dock = join(home, '.mcp-dock');
  const historyFile = join(dock, 'history.json');
  const paths = {
    code: join(home, '.claude.json'),
    codex: join(home, '.codex/config.toml'),
    cursor: join(home, '.cursor/mcp.json'),
    claude: platform === 'darwin'
      ? join(home, 'Library/Application Support/Claude/claude_desktop_config.json')
      : join(home, 'AppData/Roaming/Claude/claude_desktop_config.json'),
    vscode: platform === 'darwin'
      ? join(home, 'Library/Application Support/Code/User/mcp.json')
      : join(home, '.config/Code/User/mcp.json'),
  };
  const read = p => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  // Adds or removes one server entry in a JSON settings file on this computer, keeping comments and every
  // other setting (only the spacing of the server list may change). Existing secrets are never read out or
  // changed. New entries are checked by setup(), which refuses secrets. Unreadable files are left alone.
  function edit(text, key, id, entry) {
    const errors = [];
    const doc = text.trim() ? parseJSONC(text, errors, {allowTrailingComma: true}) : {};
    if (errors.length || doc === null || typeof doc !== 'object' || Array.isArray(doc)) fail('This settings file is not valid JSON, so it could not be read. Fix or move it, then make a new plan.');
    if (doc[key] !== undefined && (doc[key] === null || typeof doc[key] !== 'object' || Array.isArray(doc[key]))) fail(`“${key}” in this settings file is not a list of servers, so it was left alone. Fix it, then make a new plan.`);
    const base = text.trim() ? text : '{}\n';
    return applyEdits(base, modify(base, [key, id], entry, {formattingOptions: {insertSpaces: true, tabSize: 2}}));
  }
  const has = async program => (await run(program, ['--version'])).code === 0;

  function find(query = '') {
    const q = query.trim().toLowerCase();
    return catalog()
      .filter(s => !q || s.id.includes(q) || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
      .map(({id, name, description, transport, auth, note, caution, url}) => ({id, name, description, kind: transport === 'http' ? 'remote' : 'local', signIn: auth, url, note: caution || note}));
  }

  async function detect() {
    const [code, codex, vscode] = await Promise.all([has('claude'), has('codex'), has('code')]);
    const info = {
      code: [code, code ? 'claude command found' : 'claude command not found'],
      codex: [codex, codex ? 'codex command found' : 'codex command not found'],
      claude: [existsSync(dirname(paths.claude)), existsSync(dirname(paths.claude)) ? 'Claude Desktop settings folder found' : 'Claude Desktop not found'],
      cursor: [existsSync(join(home, '.cursor')), existsSync(join(home, '.cursor')) ? '~/.cursor found' : 'Cursor not found'],
      vscode: [vscode, vscode ? 'code command found' : 'code command not on PATH'],
      chatgpt: [false, 'ChatGPT connectors can only be added on chatgpt.com'],
    };
    return ORDER.map(id => ({id, name: apps[id].name, installed: info[id][0], why: info[id][1]}));
  }

  function server({server: wanted, url, command, args = [], name, auth = 'none', token_variable, folder}) {
    if (wanted) {
      const s = catalog().find(r => r.id === wanted || r.name.toLowerCase() === String(wanted).toLowerCase());
      if (!s) fail(`“${wanted}” is not in the catalog. Use find_servers, or give a URL or command for a custom server.`);
      if (s.args?.includes('{{folder}}') && !folder) fail(`${s.name} needs a folder: give an absolute path to a dedicated, empty folder.`);
      return s;
    }
    if (!name) fail('Give the custom server a short name.');
    const id = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
    checkId(id);
    if (url) {
      const {loop} = checkUrl(url);
      if (loop) fail('Use a public HTTPS address for the helper. Local addresses need a manual setup.');
      if (!['none', 'oauth', 'token'].includes(auth)) fail('Sign-in must be none, oauth or token.');
      if (auth === 'token' && !token_variable) fail('A token server needs token_variable: the name of the environment variable that will hold the token.');
      return {id, name, custom: true, transport: 'http', url, auth, envName: token_variable};
    }
    if (command) { checkLocal(command, args); return {id, name, custom: true, transport: 'stdio', command, args, auth: 'none'}; }
    fail('Give a catalog server, a URL, or a command.');
  }

  function present(app, id) {
    try {
      if (app === 'code') return !!JSON.parse(read(paths.code) || '{}').mcpServers?.[id];
      if (app === 'codex') return !!readTOML(read(paths.codex) || '').mcp_servers?.[id];
      if (['cursor', 'claude', 'vscode'].includes(app)) return !!parseJSONC(read(paths[app]) || '{}')?.[app === 'vscode' ? 'servers' : 'mcpServers']?.[id];
    } catch { return false; }
    return false;
  }

  function step(app, s, folder, remove) {
    const remote = s.transport === 'http', id = s.id, at = {app, name: apps[app].name};
    if (app === 'chatgpt') return {...at, kind: 'manual', text: remote ? `On chatgpt.com, open Plugins, choose Add, then “Add custom MCP server”. Name it ${s.name}, paste ${s.url}, set Authentication to ${s.auth === 'none' ? 'No authentication' : 'OAuth'}, read the warning and create it, then choose Connect.` : 'ChatGPT cannot run local servers.'};
    const exists = present(app, id);
    if (remove) {
      if (!exists) return {...at, kind: 'skip', text: `${s.name} is not set up in ${apps[app].name}.`};
      if (app === 'code') return {...at, kind: 'command', program: 'claude', args: ['mcp', 'remove', '--scope', 'user', id], text: `Remove ${s.name} from Claude Code (all projects).`};
      if (app === 'codex') return {...at, kind: 'command', program: 'codex', args: ['mcp', 'remove', id], text: `Remove ${s.name} from ~/.codex/config.toml.`};
      const text = read(paths[app]);
      const key = app === 'vscode' ? 'servers' : 'mcpServers';
      return {...at, kind: 'file', path: paths[app], before: text, after: edit(text, key, id, undefined), text: `Remove ${s.name} from ${paths[app]}.`};
    }
    if (exists) return {...at, kind: 'skip', text: `${s.name} is already set up in ${apps[app].name}.`};
    if (app === 'claude' && remote) return {...at, kind: 'manual', text: `Claude Desktop adds remote servers in Customize › Connectors: choose Add, then “Add custom connector”, and paste ${s.url}.`};
    const r = setup(s, app === 'claude' ? 'claude' : app, folder);
    const e = r.entry, variable = r.variable;
    if (app === 'code') {
      if (variable) return {...at, kind: 'user', text: `${s.name} needs a token. Run this line yourself in a terminal; it asks for the token without showing it, and the helper never sees it.`,
        command: `read -rs "${variable}?${id} token: " && echo && claude mcp add --scope user --transport http ${quote(id)} ${quote(e.url)} --header "Authorization: Bearer $${variable}"; unset ${variable}`};
      const args = remote ? ['mcp', 'add', '--scope', 'user', '--transport', 'http', id, e.url] : ['mcp', 'add', '--scope', 'user', id, '--', e.command, ...e.args];
      return {...at, kind: 'command', program: 'claude', args, text: `Add ${s.name} to Claude Code for all projects (saved in ~/.claude.json).`};
    }
    if (app === 'codex') {
      const tok = e.bearer_token_env_var ? ['--bearer-token-env-var', e.bearer_token_env_var] : [];
      const args = remote ? ['mcp', 'add', id, '--url', e.url, ...tok] : ['mcp', 'add', id, '--', e.command, ...e.args];
      return {...at, kind: 'command', program: 'codex', args, text: `Add ${s.name} to ~/.codex/config.toml.` + (tok.length ? ` Codex stores only the variable name: set ${e.bearer_token_env_var} in the environment that starts Codex.` : '')};
    }
    if (app === 'vscode') return {...at, kind: 'command', program: 'code', args: ['--add-mcp', JSON.stringify({name: id, ...e})], text: `Add ${s.name} to your VS Code user profile.` + (variable ? ` VS Code asks for the token the first time.` : '')};
    // Cursor and Claude Desktop: merge into the existing file, keeping everything else.
    const before = read(paths[app]);
    return {...at, kind: 'file', path: paths[app], before, after: edit(before, 'mcpServers', id, e), text: `Add ${s.name} to ${paths[app]}, keeping your other servers.` + (variable ? ` Set ${variable} in the environment that starts ${apps[app].name}.` : '')};
  }

  async function plan(input) {
    const s = server(input), remove = !!input.remove;
    const installed = (await detect()).filter(a => a.installed).map(a => a.id);
    const targets = input.apps?.length ? input.apps : installed;
    for (const t of targets) if (!apps[t]) fail(`Unknown app “${t}”. Use one of: ${ORDER.join(', ')}.`);
    const steps = ORDER.filter(a => targets.includes(a)).map(a => {
      try { return step(a, s, input.folder, remove); } catch (e) { return {app: a, name: apps[a].name, kind: 'skip', text: e.message}; }
    });
    const id = randomUUID();
    plans.set(id, {s, steps, remove});
    const verb = remove ? 'Remove' : 'Set up';
    const summary = `${verb} ${s.name}${s.url ? ` (${s.url})` : ''}:\n` + steps.map(x => `- ${x.name}: ${x.text}${x.kind === 'command' ? `\n  runs: ${x.program} ${x.args.map(quote).join(' ')}` : ''}${x.kind === 'user' ? `\n  you run: ${x.command}` : ''}`).join('\n')
      + (s.caution ? `\nCaution: ${s.caution}` : '') + (s.custom ? '\nCustom server: check that you trust this provider before enabling its tools.' : '');
    return {id, summary, steps: steps.map(({after, before, ...x}) => x)};
  }

  function history() { try { return JSON.parse(read(historyFile) || '[]'); } catch { return []; } }
  function saveHistory(h) { mkdirSync(dock, {recursive: true}); writeFileSync(historyFile, JSON.stringify(h.slice(-50), null, 2)); }
  function writeSafely(link, text) {
    // Write through a linked settings file so the link itself is kept.
    const path = existsSync(link) ? realpathSync(link) : link;
    mkdirSync(dirname(path), {recursive: true});
    const tmp = path + '.mcp-dock-tmp';
    writeFileSync(tmp, text.endsWith('\n') ? text : text + '\n');
    renameSync(tmp, path);
  }

  async function apply(planId) {
    const p = plans.get(planId);
    if (!p) fail('That plan was not found or was already used. Make a new plan with plan_setup.');
    plans.delete(planId);
    const changeId = randomUUID(), stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const undo = [], results = [];
    for (const x of p.steps) {
      if (['skip', 'manual', 'user'].includes(x.kind)) { results.push({app: x.app, status: x.kind === 'skip' ? 'skipped' : 'manual', text: x.kind === 'user' ? x.text + '\n' + x.command : x.text}); continue; }
      try {
        if (x.kind === 'command') {
          const r = await run(x.program, x.args);
          if (r.code !== 0) throw new Error((r.stderr || r.stdout || `exit ${r.code}`).trim().slice(0, 400));
          if (x.program === 'claude') undo.push({kind: 'command', program: 'claude', args: p.remove ? null : ['mcp', 'remove', '--scope', 'user', p.s.id]});
          if (x.program === 'codex') undo.push({kind: 'command', program: 'codex', args: p.remove ? null : ['mcp', 'remove', p.s.id]});
          if (x.program === 'code') undo.push({kind: 'note', text: 'VS Code: remove it with “MCP: List Servers”.'});
        } else {
          // Never overwrite edits made after the plan was shown.
          if (read(x.path) !== x.before) throw new Error(`${x.path} has changed since the plan was made. Make a new plan.`);
          let backup = null;
          if (existsSync(x.path)) {
            backup = join(dock, 'backups', stamp, x.app + '-' + x.path.split('/').pop());
            mkdirSync(dirname(backup), {recursive: true});
            copyFileSync(x.path, backup);
          }
          writeSafely(x.path, x.after);
          undo.push({kind: 'restore', path: x.path, backup});
        }
        results.push({app: x.app, status: 'done', text: x.text});
      } catch (e) { results.push({app: x.app, status: 'failed', text: e.message}); }
    }
    if (undo.length) saveHistory([...history(), {changeId, at: new Date().toISOString(), server: p.s.id, remove: p.remove, undo}]);
    const checks = p.remove ? [] : await verify(p.s, p.steps.filter(x => ['command', 'file'].includes(x.kind)).map(x => x.app));
    return {changeId, results, checks};
  }

  async function verify(s, targets) {
    const checks = [];
    for (const app of targets) {
      if (app === 'code') {
        const r = await run('claude', ['mcp', 'get', s.id]);
        checks.push({app, ok: r.code === 0 && /connected/i.test(r.stdout), text: (r.stdout.match(/Status:.*$/m)?.[0] || r.stderr || 'not found').trim()});
      } else if (['codex', 'cursor', 'claude', 'vscode'].includes(app)) {
        checks.push({app, ok: present(app, s.id), text: present(app, s.id) ? 'entry found in settings' : 'entry not found'});
      }
    }
    if (s.transport === 'http' && s.auth === 'none' && probe) {
      const r = await probe(s.url).catch(e => ({state: 'error', message: e.message}));
      checks.push({app: 'server', ok: r.state === 'ok', text: r.state === 'ok' ? `server answered with ${r.tools?.length ?? 0} tools` : (r.message || r.state)});
    }
    return checks;
  }

  async function check(input) {
    const s = server(input);
    const targets = input.apps?.length ? input.apps : (await detect()).filter(a => a.installed).map(a => a.id);
    return verify(s, targets);
  }

  async function undoLast() {
    const h = history();
    const last = h.pop();
    if (!last) fail('There is nothing to undo.');
    const results = [];
    for (const u of [...last.undo].reverse()) {
      try {
        if (u.kind === 'restore') {
          if (u.backup) copyFileSync(u.backup, u.path); else rmSync(u.path, {force: true});
          results.push({status: 'done', text: u.backup ? `Restored ${u.path} from its backup.` : `Removed ${u.path}, which the helper had created.`});
        } else if (u.kind === 'command' && u.args) {
          const r = await run(u.program, u.args);
          results.push({status: r.code === 0 ? 'done' : 'failed', text: `${u.program} ${u.args.join(' ')}: ${(r.stdout || r.stderr).trim().slice(0, 200)}`});
        } else results.push({status: 'manual', text: u.text || 'Add it again with a new plan.'});
      } catch (e) { results.push({status: 'failed', text: e.message}); }
    }
    saveHistory(h);
    return {changeId: last.changeId, server: last.server, results};
  }

  return {find, detect, plan, apply, check, undo: undoLast, history};
}

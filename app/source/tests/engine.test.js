// Offline checks only. No editors, shell commands, downloads or service credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parse as parseToml} from 'smol-toml';
import {parse as parseJsonc} from 'jsonc-parser';
import '../src/recipes.js';
import {apps, setup, table, combine, inspect, checkUrl, checkLocal, checkId, checkFolder} from '../src/engine.js';

const catalog = globalThis.RECIPES;
const recipe = name => {
  const found = catalog.find(s => s.id === name);
  assert.ok(found, 'Missing catalog entry ' + name);
  return found;
};
const project = '/Users/reader/Documents/Study files 日本語';
const windows = 'C:\\Users\\Reader\\Study files 日本語';
const clients = ['vscode', 'cursor', 'chatgpt', 'claude', 'code', 'codex'];
const fileClients = clients.filter(id => id !== 'chatgpt');
const maps = {vscode:'servers', cursor:'mcpServers', claude:'mcpServers', code:'mcpServers', codex:'mcp_servers'};
const serialize = value => JSON.parse(JSON.stringify(value));
function read(text,id) {
  if (id === 'codex') return serialize(parseToml(text));
  if (id !== 'vscode') return JSON.parse(text);
  const errors = [];
  const obj = parseJsonc(text, errors, {allowTrailingComma:true});
  assert.deepEqual(errors, []);
  return obj;
}
const cloud = (s,id) => id === 'chatgpt' || (id === 'claude' && s.transport === 'http');
const blocked = (s,id) => (id === 'chatgpt' && s.transport === 'stdio') || (cloud(s,id) && s.auth === 'token');
const itemsFor = id => catalog.filter(s => !cloud(s,id)).map(s => ({s,folder:project}));
const server = (properties={}) => ({
  id:'example', name:'Example', custom:true, transport:'http', auth:'none', url:'https://example.org/mcp', ...properties
});
const config = (props, id='cursor') => JSON.stringify({[maps[id]]:{existing:props}});

test('Catalog IDs are unique and the expected clients are present', () => {
  assert.deepEqual(Object.keys(apps).sort(), [...clients].sort());
  assert.equal(new Set(catalog.map(s=>s.id)).size, catalog.length);
  for (const s of catalog) {
    checkId(s.id);
    assert.equal(new URL(s.docs).protocol,'https:');
    assert.ok(['http','stdio'].includes(s.transport));
    assert.ok(['none','oauth','token','optional'].includes(s.auth));
  }
});

for (const id of clients) for (const s of catalog) {
  test(apps[id].name + ' / ' + s.name, () => {
    const item = {s,folder:project};
    if (blocked(s,id)) {
      assert.throws(() => setup(s,id,project), /publicly|token|GitHub|remote server/i);
      assert.throws(() => combine('',id,[item]));
      return;
    }
    const result = setup(s,id,project);
    const auth = s.id === 'github' && id === 'vscode' ? 'oauth' : s.auth;
    assert.equal(result.auth,auth);
    assert.equal(result.direct,cloud(s,id));
    if (result.direct) {
      assert.equal(result.text,s.url);
      assert.equal(result.link, id === 'chatgpt' ? 'https://chatgpt.com/plugins' : 'https://claude.ai/customize/connectors');
      assert.throws(() => combine('',id,[item]), /connector|catalog/i);
      return;
    }
    assert.equal(table(id),maps[id]);
    const parsed = read(result.text,id);
    assert.deepEqual(parsed,{[maps[id]]:{[s.id]:result.entry}});
    const checked = inspect(result.text,id);
    assert.deepEqual(checked.names,[s.id]);
    assert.deepEqual(serialize(checked.servers[s.id]), result.entry);
    const entry = result.entry;
    if (id === 'vscode' || id === 'code' || (id === 'cursor' && s.transport === 'stdio')) assert.equal(entry.type,s.transport);
    if (id === 'codex') assert.equal(entry.type,undefined);
    if (s.transport === 'http') {
      assert.equal(entry.url,s.url);
      assert.equal(entry.command,undefined);
      if (auth === 'token') {
        assert.match(result.variable, /^[A-Za-z_][A-Za-z0-9_]*$/);
        if (id === 'codex') assert.equal(entry.bearer_token_env_var,result.variable);
        else assert.equal(entry.headers.Authorization, 'Bearer $' + '{' + (id === 'code' ? '' : 'env:') + result.variable + '}');
      } else {
        assert.equal(entry.headers,undefined);
        assert.equal(entry.bearer_token_env_var,undefined);
      }
    } else {
      assert.equal(entry.url,undefined);
      assert.equal(entry.command,s.command);
      assert.deepEqual(entry.args,s.args.map(a => a === '{{folder}}' ? project : a));
    }
    if (s.transport === 'http' && id === 'vscode') {
      const url = new URL(result.link);
      assert.equal(url.protocol,'vscode:');
      assert.equal(url.pathname,'mcp/install');
      assert.deepEqual(JSON.parse(decodeURIComponent(url.search.slice(1))), {name:s.id,...entry});
    } else if (s.transport === 'http' && id === 'cursor') {
      const url = new URL(result.link);
      assert.equal(url.protocol,'cursor:');
      assert.equal(url.host,'anysphere.cursor-deeplink');
      assert.equal(url.pathname,'/mcp/install');
      assert.equal(url.searchParams.get('name'),s.id);
      assert.deepEqual(JSON.parse(Buffer.from(url.searchParams.get('config'),'base64').toString('utf8')),entry);
    } else assert.ok(!result.link);
    assert.deepEqual(read(combine('',id,[item]),id),parsed);
    assert.throws(() => combine(result.text,id,[item]), /already exists|duplicate|conflict/i);
  });
}

for (const id of fileClients) {
  test('Merge multiple servers while preserving existing values in ' + apps[id].name, () => {
    const old = {command:'node',args:['old server.js'],env:{LANG:'en_US'}};
    if (['vscode','code','cursor'].includes(id)) old.type='stdio';
    const text = id === 'codex'
      ? '# keep this comment\nmodel = "example"\n[mcp_servers.old]\ncommand = "node"\nargs = ["old server.js"]\n[mcp_servers.old.env]\nLANG = "en_US"'
      : JSON.stringify({other:{nested:[2,true,'unchanged']},[maps[id]]:{old}});
    const items = itemsFor(id);
    const output = combine(text,id,items);
    const parsed = read(output,id);
    const expected = read(text,id);
    for (const item of items) expected[maps[id]][item.s.id] = setup(item.s,id,item.folder).entry;
    assert.deepEqual(parsed,expected);
    assert.equal(inspect(output,id).names.length,items.length + 1);
    if (id === 'codex') assert.ok(output.includes('# keep this comment'));
    assert.throws(() => combine(text,id,[]), /at least one/i);
    assert.throws(() => combine(text,id,[items[0],items[0]]),/already exists|duplicate|conflict/i);
    const conflict = {s:{...recipe('time'),id:'old'}};
    assert.throws(() => combine(text,id,[...items,conflict]),/already exists|duplicate|conflict/i);
    assert.deepEqual(read(text,id)[maps[id]],{old});
  });

  test('Filesystem folder paths stay a single argument in ' + apps[id].name, () => {
    const s = recipe('filesystem');
    for (const path of [windows,project]) {
      const entry = read(setup(s,id,path).text,id)[maps[id]][s.id];
      assert.equal(entry.args.filter(a=>a===path).length,1);
      assert.ok(entry.args.includes('--read-only'));
      assert.ok(entry.args.includes('--confine-roots'));
    }
    assert.throws(() => setup(s,id,''),/folder/i);
  });
}

test('VS Code preserves comment text, inputs, existing values and CRLF in a JSONC file', () => {
  const text = [
    '{', '  // keep this comment',
    '  "inputs": [{"id":"name","type":"promptString","description":"Display name"}],',
    '  "servers": {',
    '    "old": {"type":"stdio","command":"node","args":["example.js"]},',
    '  },', '}'
  ].join('\r\n');
  const merged = combine(text,'vscode',[{s:recipe('notion')},{s:recipe('time')}]);
  assert.ok(merged.includes('// keep this comment'));
  assert.doesNotMatch(merged, /(?<!\r)\n/);
  assert.deepEqual(read(merged,'vscode').inputs,read(text,'vscode').inputs);
  assert.deepEqual(read(merged,'vscode').servers.old,read(text,'vscode').servers.old);
  assert.throws(() => inspect(text,'cursor'));
});

test('Codex rejects broken TOML, duplicate tables and a JSON client map', () => {
  for (const bad of ['[mcp_servers.docs','[mcp_servers.docs]\nurl = "https://example.org/mcp"\n[mcp_servers.docs]','[mcpServers.docs]\ncommand = "node"']) {
    assert.throws(() => inspect(bad,'codex'),/TOML|wrong format/i);
    assert.throws(() => combine(bad,'codex',[{s:recipe('time')}]));
  }
});

test('Reject malformed, oversized, ambiguous and mismatched configuration files', () => {
  const cases = [
    ['','cursor',/paste|open/i],[' '.repeat(200001),'vscode',/200,000/],
    ['{"a":1,\n"b":}','code',/line 2/i], ['{"a":true,}','cursor',/strict JSON/i],
    ['{"k":"a","k":"b"}','cursor',/repeated/i],
    ['{"a":{"__proto__":true}}','cursor',/reserved/i],
    ['{"mcpServers":{"example":{},"example":{}}}','code',/repeated/i],
    ['{"servers":{}}','cursor',/wrong format/i], ['{"mcpServers":{}}','vscode',/wrong format/i],
    ['{"mcpServers":[]}','cursor',/object/i], ['{"mcpServers":{"":{}}}','cursor',/name/i],
    ['{"mcpServers":{"one":null}}','cursor',/object/i], ['[]','cursor',/object/i],
    [config({command:'node',url:'https://example.org/mcp'}),'cursor',/exactly one/i],
    [config({url:1}),'cursor',/text/i], [config({url:'https://example.org/mcp'}),'claude',/connectors/i],
    [config({url:'https://example.org/mcp'}),'code',/transport/i],
    [config({url:'https://example.org/mcp',type:'stdio'}),'cursor',/transport/i],
    [config({command:' ' }),'claude',/empty/i], [config({command:'node',args:[1]}),'claude',/strings/i],
    [config({command:'node',type:'http'}),'code',/stdio/i], [config({command:'node',env:[]}),'cursor',/object/i],
    [config({url:'https://example.org/mcp',headers:'oops'}),'cursor',/object/i],
    ['{"deep":'+'['.repeat(50)+'0'+']'.repeat(50)+'}','cursor',/deep/i],
    [JSON.stringify({mcpServers:Object.fromEntries(Array.from({length:251},(_,n)=>['s'+n,{command:'node'}]))}),'cursor',/250/]
  ];
  for(const [text,id,pattern] of cases) assert.throws(() => inspect(text,id),pattern,id+' '+text.slice(0,50));
});

test('Cloud clients reject local network addresses while editors accept loopback', () => {
  for(const url of ['http://localhost:3210/mcp','http://127.0.0.1:8080/mcp','http://[::1]:8021/mcp']) {
    assert.equal(checkUrl(url).loop,true);
    for (const id of ['cursor','code','vscode','codex']) assert.equal(setup(server({url}),id).entry.url,url);
  }
  for (const url of ['http://localhost:8080/mcp','https://127.0.0.1/mcp','https://192.168.1.4/mcp','https://172.31.0.1/mcp','https://10.0.2.2/mcp','https://db.internal/mcp','https://example.local/mcp','https://[::1]/mcp'])
    for (const id of ['chatgpt','claude']) assert.throws(() => setup(server({url}),id),/cloud|public/i);
});

test('Custom server links, variables and validation', () => {
  for (const id of ['cursor','vscode','code','codex']) {
    assert.ok(!setup(server(),id).link);
    const token = setup(server({auth:'token',envName:'SERVICE_SECRET'}),id);
    assert.ok(!token.link);
    assert.ok(token.text.includes('SERVICE_SECRET'));
    inspect(token.text,id);
    assert.throws(() => setup(server({auth:'token',envName:'a name'}),id),/variable/i);
  }
  for(const id of ['chatgpt','claude']) assert.throws(() => setup(server({auth:'token',envName:'MY_TOKEN'}),id));
  for (const url of ['','foo','//host/mcp','https:/host/mcp','http://example.org/mcp','ftp://example.org/mcp','https://user:pass@example.org/mcp','https://example.org/mcp?key=x','https://example.org/mcp#id','https://example.org/my path','https://example.org/mcp\\test'])
    assert.throws(() => checkUrl(url), undefined, url);
  for (const id of ['','__proto__','constructor','prototype','a.b','a b','-first','a'.repeat(65)]) assert.throws(() => checkId(id));
  for (const path of ['','/','C:\\','./data','~/private','/a/../private','/%HOME%','/var/*','/Users/$USER/private']) assert.throws(() => checkFolder(path));
  for (const cmd of ['','node script.js','./run','node;ls']) assert.throws(() => checkLocal(cmd,[]));
  for (const args of [null,'--test',[1],['--password','example'],['--token=example'],['--api-key','example'],['ghp_ExampleExampleExample32']]) assert.throws(() => checkLocal('node',args));
  assert.doesNotThrow(() => checkLocal('C:\\Program Files\\Node\\node.exe',['D:\\Demo folder\\main.js']));
});

test('Warn on likely credentials and permit variable references without exposing values in errors', () => {
  for (const cfg of [
    {command:'node',env:{API_KEY:'exampleSensitiveValue'}},
    {url:'https://example.org/mcp',headers:{Authorization:'Bearer exampleSensitiveValue'}},
    {command:'node',args:['ghp_exampleSensitiveValue']}
  ]) {
    assert.throws(() => inspect(config(cfg),'cursor'), e => /credential|secret/i.test(e.message) && !e.message.includes('exampleSensitiveValue'));
  }
  const reference = 'Bearer $' + '{env:TOKEN}';
  assert.doesNotThrow(() => inspect(config({url:'https://example.org/mcp',headers:{Authorization:reference}}),'cursor'));
});

test('Block credential-looking IDs, argument flags and header errors before export',()=>{
  const fake='ghp_ExampleExampleExample32';
  assert.throws(()=>setup(server({auth:'token',envName:fake}),'cursor'));
  assert.throws(()=>checkId(fake));
  for(const entry of [{command:'node',args:['--password','fake']},{url:'https://example.org/mcp',headers:null},{command:'node',env:{SECRET:123}}])assert.throws(()=>inspect(config(entry),'cursor'));
  assert.throws(()=>inspect('// '+fake+'\n{"servers":{}}','vscode'));
  assert.throws(()=>inspect('{"servers":{"docs":{"url":"https://example.org/mcp"}}}','vscode'));
  for(const url of ['https://localhost./mcp','https://x.local./mcp','https://0.0.0.0/mcp'])assert.throws(()=>setup(server({url}),'chatgpt'));
  assert.ok(setup(server({id:'github',auth:'token',envName:'MY_TOKEN'}),'vscode').entry.headers);
});


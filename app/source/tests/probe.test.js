// Run with node --conditions=browser --test probe.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { probe } from '../src/probe.js';

const url = 'https://mcp.example.org/mcp';
const valid = (id, result) => Response.json({ jsonrpc: '2.0', id, result });
const tool = name => ({ name, inputSchema: { type: 'object' } });

function stub(t, respond) {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const rpc = JSON.parse(init.body);
    requests.push({ input, init, rpc });
    return respond(rpc, init);
  });
  t.after(() => {
    for (const { input, init } of requests) {
      assert.equal(input, url);
      assert.equal(init.mode, 'cors');
      assert.equal(init.credentials, 'omit');
      assert.equal(init.referrerPolicy, 'no-referrer');
      assert.equal(init.redirect, 'error');
      assert.equal(init.method, 'POST');
      assert.equal(init.headers.has('authorization'), false);
      assert.equal(init.headers.has('cookie'), false);
      assert.equal(init.signal.aborted, true);
    }
  });
  return requests;
}

function legacy({ method, id, params }) {
  switch (method) {
    case 'server/discover': return new Response(null, { status: 400 });
    case 'initialize': return valid(id, {
      serverInfo: { name: 'Mock', version: '1' },
      protocolVersion: params.protocolVersion, capabilities: { tools: {} }
    });
    case 'notifications/initialized': return new Response(null, { status: 202 });
    default: throw new Error('Unexpected request');
  }
}

test('legacy protocol, first page only and limited display', async t => {
  const calls = stub(t, rpc => rpc.method === 'tools/list'
    ? valid(rpc.id, { tools: Array.from({ length: 25 }, (_, n) => tool('check_' + n)), nextCursor: 'more' })
    : legacy(rpc));
  const output = await probe(url);
  assert.deepEqual(calls.map(c => c.rpc.method), ['server/discover', 'initialize', 'notifications/initialized', 'tools/list']);
  assert.equal(output.state, 'ok');
  assert.equal(output.name, 'Mock');
  assert.equal(output.tools.length, 16);
  assert.equal(output.more, true);
});

test('modern protocol, no initialization round trip or extra pages', async t => {
  const calls = stub(t, ({ id, method }) => valid(id, {
    resultType: 'complete', ttlMs: 0, cacheScope: 'private', ...(method === 'server/discover'
      ? { supportedVersions: ['2026-07-28'], capabilities: { tools: {} } }
      : { tools: [tool('sample')], nextCursor: 'next' })
  }));
  const output = await probe(url);
  assert.deepEqual(calls.map(c => c.rpc.method), ['server/discover', 'tools/list']);
  assert.equal(output.state, 'ok');
  assert.deepEqual(output.tools, ['sample']);
  assert.equal(output.more, true);
});

test('streamed reply', async t => {
  stub(t, rpc => rpc.method === 'tools/list'
    ? new Response('event: message\ndata: ' + JSON.stringify({ jsonrpc: '2.0', id: rpc.id, result: { tools: [tool('stream')] } }) + '\n\n',
        { headers: { 'content-type': 'text/event-stream' } })
    : legacy(rpc));
  const output = await probe(url);
  assert.equal(output.state, 'ok');
  assert.deepEqual(output.tools, ['stream']);
});

test('only a discovery request when there are no tools', async t => {
  const calls = stub(t, ({ id }) => valid(id, { supportedVersions: ['2026-07-28'], capabilities: {} }));
  const output = await probe(url);
  assert.equal(output.state, 'ok');
  assert.deepEqual(output.tools, []);
  assert.equal(calls.length, 1);
});

test('refuse unsafe and credential-bearing URLs without a request', async t => {
  const calls = stub(t, () => { throw new Error('Unexpected network request'); });
  for (const bad of ['not a url','http://mcp.example.org/mcp', 'https://127.0.0.1', 'https://localhost/',
    'https://client:secret@mcp.example.org',url + '?token=secret',url + '#token=secret']) {
    assert.equal((await probe(bad)).state, 'error');
  }
  assert.equal(calls.length, 0);
});

for (const code of [401, 403, 429, 503]) {
  test('HTTP ' + code + ' never leaks response details, retries or requests authentication', async t => {
    const calls = stub(t, () => new Response('Sensitive information', { status: code, headers: {
      'www-authenticate': 'Bearer resource_metadata="https://redirect.example.org/"'
    } }));
    const result = await probe(url);
    assert.equal(result.state, code === 401 || code === 403 ? 'auth' : 'unavailable');
    assert.doesNotMatch(result.message, /Sensitive/);
    assert.equal(calls.length, 1);
  });
}

test('network failure is inconclusive', async t => {
  stub(t, () => { throw new TypeError('Failed to fetch'); });
  const result = await probe(url);
  assert.equal(result.state, 'unavailable');
  assert.match(result.message, /CORS/);
});

test('body limit applies without content-length', async t => {
  stub(t, rpc => rpc.method === 'tools/list' ? valid(rpc.id, { tools: [tool('a'.repeat(800000))] }) : legacy(rpc));
  const result = await probe(url);
  assert.equal(result.state, 'unavailable');
  assert.match(result.message, /too large/);
});

test('cancels during discovery', async t => {
  const stop = new AbortController();
  stub(t, (_, init) => new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(new Error('Network cancelled')), { once: true });
    stop.abort();
  }));
  assert.match((await probe(url, stop.signal)).message, /canceled/);
});

test('invalid handshake never reports success', async t => {
  stub(t, () => new Response('Error page', { headers: { 'content-type': 'text/html' } }));
  assert.notEqual((await probe(url)).state, 'ok');
});

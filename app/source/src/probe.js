import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';

const BUDGET_MS = 9000;
const MAX_BYTES = 768 * 1024;
const MAX_NAMES = 16;
const unavailable = message => ({ state: 'unavailable', message });
const label = input => String(input ?? '').replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim().slice(0, 100);

/**
 * Call only with an exact, built-in catalog URL approved by the user.
 * The caller enforces the catalog allow-list and renders names as plain text.
 * This check proves only anonymous MCP discovery from the current browser.
 */
export async function probe(url, signal) {
  let endpoint;
  try { endpoint = new URL(url); } catch {}
  if (!endpoint || endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
      endpoint.search || endpoint.hash || endpoint.port || !/\.[a-z]{2,}$/.test(endpoint.hostname) ||
      /\.(?:local|localhost|internal|home|lan|arpa)$/.test(endpoint.hostname)) {
    return { state: 'error', message: 'Choose a public HTTPS endpoint from the catalog.' };
  }
  if (signal?.aborted) return unavailable('Check canceled.');
  if (!globalThis.AbortSignal?.any || !globalThis.TransformStream) {
    return unavailable('This browser cannot run the check. Try a newer browser or check in your AI app.');
  }

  const stop = new AbortController();
  const deadline = setTimeout(() => stop.abort(), BUDGET_MS);
  const cancel = () => stop.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  let remaining = MAX_BYTES;
  let status = 0;
  let network = false;
  let tooLarge = false;
  let client, transport;
  const allowed = new Map([
    ['server/discover', 2], // Includes one protocol version negotiation retry.
    ['initialize', 1],
    ['notifications/initialized', 1],
    ['tools/list', 1]
  ]);

  function rejectLarge() {
    tooLarge = true;
    stop.abort();
    throw new Error('Size limit');
  }

  // No redirects, auth flow, cookies, tool calls, server-initiated actions,
  // pagination, or standing subscription. Only accept a short first page.
  async function limitedFetch(input, init) {
    if (String(input) !== endpoint.href || stop.signal.aborted) throw new Error('Request blocked');
    // The SDK may try to listen after a 202. Decline locally without a GET.
    if (init.method === 'GET') return new Response(null, { status: 405 });
    if (init.method !== 'POST') throw new Error('Unexpected method');
    const rpc = JSON.parse(init.body);
    const count = allowed.get(rpc.method);
    if (!count || rpc.jsonrpc !== '2.0') throw new Error('Unexpected request');
    allowed.set(rpc.method, count - 1);
    const headers = new Headers();
    const offered = new Headers(init.headers);
    for (const key of ['accept', 'content-type', 'mcp-session-id', 'mcp-protocol-version', 'mcp-method']) {
      if (offered.has(key)) headers.set(key, offered.get(key));
    }
    const active = init.signal ? AbortSignal.any([stop.signal, init.signal]) : stop.signal;
    let response;
    status = 0;
    network = false;
    try {
      response = await fetch(endpoint.href, {
        method: 'POST', body: init.body, headers, signal: active,
        credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors',
        cache: 'no-store', redirect: 'error'
      });
    } catch (error) {
      network = true;
      throw error;
    }
    status = response.status;
    // Do not retry a denied or rate-limited request with an older protocol.
    if ([401, 403, 429].includes(status)) {
      response.body?.cancel().catch(() => {});
      stop.abort();
      throw new Error('Access unavailable');
    }
    if (!response.body) return response;
    if (Number(response.headers.get('content-length')) > remaining) {
      response.body.cancel().catch(() => {});
      rejectLarge();
    }
    const stream = response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        remaining -= chunk.byteLength;
        if (remaining < 0) rejectLarge();
        controller.enqueue(chunk);
      }
    }), { signal: active });
    return new Response(stream, { status, headers: response.headers });
  }

  try {
    client = new Client({ name: 'mcp-setup-check', version: '1.0.0' }, {
      versionNegotiation: { mode: 'auto' }, inputRequired: { autoFulfill: false }
    });
    transport = new StreamableHTTPClientTransport(endpoint, {
      fetch: limitedFetch,
      requestInit: { redirect: 'error' },
      onInsufficientScope: 'throw',
      reconnectionOptions: { maxRetries: 0, initialReconnectionDelay: 0, maxReconnectionDelay: 0, reconnectionDelayGrowFactor: 1 }
    });
    const options = { signal: stop.signal, timeout: BUDGET_MS };
    const run = async () => {
      await client.connect(transport, options);
      const name = label(client.getServerVersion()?.name) || endpoint.hostname;
      if (!client.getServerCapabilities()?.tools) {
        return { state: 'ok', name, tools: [], message: 'MCP responded without advertising tools.' };
      }
      // listTools() aggregates all pages by default. Request just the first.
      const result = await client.request({ method: 'tools/list', params: {} }, options);
      const tools = result.tools.slice(0, MAX_NAMES).map(t => label(t.name)).filter(Boolean);
      const more = result.nextCursor !== undefined || result.tools.length > MAX_NAMES;
      return { state: 'ok', name, tools, more, message: tools.length
        ? (more ? 'MCP responded. Showing a sample of its tools.' : 'MCP responded and listed its tools.')
        : 'MCP responded with no tools on the first page.' };
    };
    const interrupted = new Promise((_, reject) => {
      stop.signal.addEventListener('abort', () => reject(new Error('Stopped')), { once: true });
    });
    return await Promise.race([run(), interrupted]);
  } catch {
    if (signal?.aborted) return unavailable('Check canceled.');
    if (tooLarge) return unavailable('The response was too large for this check. Try your AI app.');
    if (status === 401 || status === 403) {
      return { state: 'auth', message: status === 401
        ? 'This server requires sign-in. Connect from your AI app to authorize access.'
        : 'The server denied access. Check sign-in and permissions in your AI app.' };
    }
    if (status === 429) return unavailable('The server is rate-limiting requests. Try again later.');
    if (stop.signal.aborted) return unavailable('The check timed out. Try again or check in your AI app.');
    if (network || !status) return unavailable('The browser could not verify this server. It may block browser requests (CORS). Try your AI app.');
    if (status >= 400) return unavailable('The server returned HTTP ' + status + '. Check its setup instructions.');
    return { state: 'error', message: 'The reply could not be verified as MCP. Check the connection in your AI app.' };
  } finally {
    clearTimeout(deadline);
    signal?.removeEventListener('abort', cancel);
    stop.abort();
    await client?.close().catch(() => {});
    // During protocol negotiation the SDK may not yet have attached the transport.
    await transport?.close().catch(() => {});
  }
}

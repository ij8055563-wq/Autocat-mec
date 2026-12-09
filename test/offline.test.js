// Offline tests: catalogue integrity, the error matcher, the tool catalogue, and
// the JSON-RPC handshake (no network calls in this file).

import test from 'node:test';
import assert from 'node:assert/strict';

import { CATALOG, matchErrors, renderErrorHints } from '../lib/errors.js';
import { TOOLS as TOOL_DATA, renderToolsInfo } from '../lib/tools-info.js';
import { TOOL_DEFINITIONS } from '../lib/tools.js';
import { handshake, startServer, textOf } from './helpers.js';

test('error catalogue is complete and consistent', () => {
  assert.ok(CATALOG.count >= 45, `expected 45+ decoded errors, got ${CATALOG.count}`);
  assert.equal(CATALOG.count, CATALOG.entries.length);
  const slugs = new Set();
  for (const entry of CATALOG.entries) {
    assert.ok(!slugs.has(entry.slug), `duplicate slug ${entry.slug}`);
    slugs.add(entry.slug);
    assert.match(entry.url, /^https:\/\/autocatsol\.com\/errors\/[a-z0-9-]+\.html$/);
    assert.ok(entry.title.length > 5, `${entry.slug} has no title`);
    assert.ok(entry.fix.length > 20, `${entry.slug} has no fix`);
    assert.ok(entry.keywords.length > 0, `${entry.slug} has no keywords`);
  }
  assert.ok(slugs.has('custom-program-error-0x1'));
  assert.ok(slugs.has('slippage-tolerance-exceeded-6001'));
  assert.ok(slugs.has('blockhash-not-found-expired'));
});

test('the JSON loader reads from disk, and over fetch when the module came from a URL', async () => {
  const { loadJson } = await import('../lib/load-json.js');

  // file: — a checkout or an npm install.
  const fromDisk = await loadJson(new URL('../lib/errors.js', import.meta.url).href, '../data/errors.json');
  assert.deepEqual(fromDisk, CATALOG);

  // https: — `deno run https://raw.githubusercontent.com/…/index.js`, where the
  // module graph is the web and readFileSync would throw "must be of scheme file".
  const originalFetch = globalThis.fetch;
  let asked = null;
  try {
    globalThis.fetch = async (url) => {
      asked = String(url);
      return new Response(JSON.stringify({ hello: 'url' }), { status: 200 });
    };
    const overHttp = await loadJson('https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/lib/errors.js', '../data/errors.json');
    assert.deepEqual(overHttp, { hello: 'url' });
    assert.equal(asked, 'https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/data/errors.json');

    // A missing catalogue is a loud error, not a silently empty one.
    globalThis.fetch = async () => new Response('nope', { status: 404 });
    await assert.rejects(
      () => loadJson('https://example.com/main/lib/errors.js', '../data/errors.json'),
      /HTTP 404/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('the error matcher finds the right page for real log lines', () => {
  const cases = [
    ['Program log: Error: Custom program error: 0x1', 'custom-program-error-0x1'],
    ['Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1771', 'slippage-tolerance-exceeded-6001'],
    ['Slippage tolerance exceeded: 6001', 'slippage-tolerance-exceeded-6001'],
    ['Blockhash not found: This blockhash was not found, transaction may have expired', 'blockhash-not-found-expired'],
    ['Error: AccountNotInitialized. Error Number: 3012', 'account-not-initialized'],
    ['AnchorError caused by account: pool. Error Code: ConstraintSeeds. Error Number: 2006', 'anchor-constraint-seeds-2006'],
    ['Transaction too large: 1400 bytes', 'transaction-too-large'],
    ['TokenAccountNotFoundError', 'token-account-not-found'],
    ['Error: insufficient lamports for rent 2039280', 'insufficient-lamports-for-rent'],
    ['429 Too Many Requests', 'rpc-429-rate-limit'],
  ];
  for (const [input, slug] of cases) {
    const matches = matchErrors(input);
    assert.ok(matches.length > 0, `no match for: ${input}`);
    assert.equal(matches[0].slug, slug, `wrong top match for “${input}”: ${matches[0].slug}`);
  }
});

test('an unknown message returns the library instead of a wrong hint', () => {
  const matches = matchErrors('my cat sat on the keyboard');
  assert.equal(matches.length, 0);
  const text = renderErrorHints('my cat sat on the keyboard', matches);
  assert.match(text, /No known Solana error matched/);
  assert.match(text, /https:\/\/autocatsol\.com\/errors\//);
});

test('the 176-tool catalogue matches the site breakdown', () => {
  assert.equal(TOOL_DATA.total, 176);
  assert.equal(TOOL_DATA.suites.length, 10);
  assert.equal(TOOL_DATA.breakdown.botCommandsWithCard + TOOL_DATA.breakdown.browserDesks, 176);
  assert.equal(TOOL_DATA.suites.reduce((sum, s) => sum + s.tools.length, 0), 100);
  assert.equal(TOOL_DATA.botCommands.length, TOOL_DATA.breakdown.botCommandsWithCard);
  for (const suite of TOOL_DATA.suites) {
    assert.ok(suite.name.length > 3);
    assert.equal(new Set(suite.tools).size, suite.tools.length, `${suite.name} repeats a tool`);
  }
});

test('tools info renders the CLI and the embed snippet, and filters', () => {
  const all = renderToolsInfo({});
  assert.match(all.text, /176 free Solana tools/);
  assert.match(all.text, /autocat-scan BONK|autocat-scan-1\.0\.0\.tgz BONK/);
  assert.match(all.text, /<iframe src="https:\/\/autocatsol\.com\/embed\.html"/);
  assert.equal(all.payload.suites.length, 10);

  const liquidity = renderToolsInfo({ suite: 'liquidity' });
  assert.equal(liquidity.payload.suites.length, 1);
  assert.match(liquidity.payload.suites[0].name, /Liquidity/);
  assert.equal(liquidity.payload.suites[0].tools.length, 10);

  const search = renderToolsInfo({ query: 'honeypot' });
  assert.ok(search.payload.matches.length >= 1, 'expected at least one honeypot tool');
});

test('tool definitions are valid MCP tools', () => {
  assert.equal(TOOL_DEFINITIONS.length, 3);
  for (const tool of TOOL_DEFINITIONS) {
    assert.match(tool.name, /^[a-z0-9_]{1,64}$/);
    assert.ok(tool.description.length > 50);
    assert.equal(tool.inputSchema.type, 'object');
    assert.ok(tool.inputSchema.properties);
    assert.equal(tool.handler, undefined, 'handlers must not be serialised to clients');
    assert.equal(tool.annotations.readOnlyHint, true);
  }
  const scan = TOOL_DEFINITIONS.find((t) => t.name === 'scan_solana_token');
  assert.deepEqual(scan.inputSchema.required, ['token']);
});

test('stdio handshake, tools/list and a notification (offline)', async () => {
  const server = startServer();
  try {
    const init = await handshake(server);
    assert.equal(init.jsonrpc, '2.0');
    assert.equal(init.result.serverInfo.name, 'autocat-mcp');
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.ok(init.result.capabilities.tools);

    const list = await server.request('tools/list', {});
    assert.equal(list.result.tools.length, 3);
    assert.deepEqual(list.result.tools.map((t) => t.name).sort(), [
      'check_solana_error_hint',
      'get_autocat_tools_info',
      'scan_solana_token',
    ]);

    const ping = await server.request('ping', {});
    assert.deepEqual(ping.result, {});

    const unknown = await server.request('tools/call', { name: 'nope', arguments: {} });
    assert.equal(unknown.error.code, -32602);

    const method = await server.request('no/such/method', {});
    assert.equal(method.error.code, -32601);

    // stdout carried protocol messages only, every one valid JSON-RPC.
    for (const message of server.seen) {
      assert.equal(message.jsonrpc, '2.0');
    }
  } finally {
    await server.close();
  }
});

test('malformed input is answered as JSON-RPC requires, and the server survives it', async () => {
  const server = startServer();
  try {
    await handshake(server);

    const parseError = server.waitFor((m) => m.error?.code === -32700);
    server.raw('{"jsonrpc": "2.0", "id": 9, oops');
    const parsed = await parseError;
    assert.equal(parsed.id, null);
    assert.match(parsed.error.message, /Parse error/);

    const invalid = server.waitFor((m) => m.error?.code === -32600);
    server.raw('"just a string"');
    assert.equal((await invalid).id, null);

    const emptyBatch = server.waitFor((m) => m.error?.code === -32600);
    server.raw('[]');
    await emptyBatch;

    // Still serving after all of that.
    const ping = await server.request('ping', {});
    assert.deepEqual(ping.result, {});
  } finally {
    await server.close();
  }
});

test('a batch of requests is answered one by one', async () => {
  const server = startServer();
  try {
    await handshake(server);
    const seen = [];
    const done = server.waitFor((m) => m.id === 77);
    server.raw(JSON.stringify([
      { jsonrpc: '2.0', id: 76, method: 'ping', params: {} },
      { jsonrpc: '2.0', id: 77, method: 'tools/list', params: {} },
    ]));
    await done;
    for (const message of server.seen) if (message.id === 76 || message.id === 77) seen.push(message.id);
    assert.deepEqual(seen.sort(), [76, 77]);
  } finally {
    await server.close();
  }
});

test('an unknown protocol version falls back to a supported one', async () => {
  const server = startServer();
  try {
    const init = await handshake(server, '1999-01-01');
    assert.equal(init.result.protocolVersion, '2025-06-18');
  } finally {
    await server.close();
  }
});

test('error hints and tools info work through the server (offline tool calls)', async () => {
  const server = startServer();
  try {
    await handshake(server);

    const hint = await server.request('tools/call', {
      name: 'check_solana_error_hint',
      arguments: { error: 'Program log: Error: Custom program error: 0x1' },
    });
    const hintText = textOf(hint);
    assert.match(hintText, /Custom program error: 0x1/);
    assert.match(hintText, /https:\/\/autocatsol\.com\/errors\/custom-program-error-0x1\.html/);
    assert.equal(hint.result.structuredContent.matches[0].confidence, 'high');

    const info = await server.request('tools/call', {
      name: 'get_autocat_tools_info',
      arguments: { suite: 'security', query: 'honeypot' },
    });
    assert.match(textOf(info), /Security/);
    assert.equal(info.result.isError, undefined);
  } finally {
    await server.close();
  }
});

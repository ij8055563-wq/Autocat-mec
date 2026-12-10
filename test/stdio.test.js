// Live test: the real network path, exactly the brief's sequence —
// initialize → tools/list → tools/call(scan_solana_token: BONK).
// Needs outbound access to api.dexscreener.com, api.rugcheck.xyz and lite-api.jup.ag.

import test from 'node:test';
import assert from 'node:assert/strict';

import { handshake, startServer, textOf } from './helpers.js';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

// A ticker neither Jupiter nor DexScreener knows: the tool must answer with a tool
// error instead of crashing, and stay usable afterwards.
const UNKNOWN_TICKER = 'ZZQQXXNOTATOKEN';

test('scan_solana_token resolves BONK and returns live market + safety data', { timeout: 120000 }, async () => {
  const server = startServer();
  try {
    await handshake(server);
    const list = await server.request('tools/list', {});
    assert.equal(list.result.tools.length, 3);

    const call = await server.request('tools/call', { name: 'scan_solana_token', arguments: { token: 'BONK' } });
    assert.equal(call.result.isError, undefined, textOf(call));
    const text = textOf(call);
    assert.match(text, /^Bonk/i);
    assert.match(text, new RegExp(BONK));
    assert.match(text, /PRICE & MARKET/);
    assert.match(text, /CONTRACT SAFETY/);
    assert.match(text, /RISK \(RugCheck\)/);
    assert.match(text, /https:\/\/autocatsol\.com\/ai\.html/);

    const data = call.result.structuredContent;
    assert.equal(data.mint, BONK);
    assert.equal(data.resolvedFrom, 'jupiter');
    assert.equal(data.chain, 'solana');
    assert.equal(typeof data.price.usd, 'number');
    assert.ok(data.price.usd > 0, 'price should be positive');
    assert.ok(data.price.usd < 1, 'BONK trades far below a dollar');
    assert.equal(typeof data.marketCap, 'number');
    assert.ok(data.marketCap > 1e6, 'BONK market cap is in the tens of millions');
    assert.ok(data.liquidityUsd > 1000);
    assert.ok(data.pairs > 1);
    assert.ok(data.risk.holders > 1000);
    assert.equal(data.authorities.mint, 'revoked');
    assert.equal(data.authorities.freeze, 'revoked');
    assert.equal(typeof data.risk.score, 'number');
    assert.ok(data.risk.score >= 0 && data.risk.score <= 100);
    assert.equal(data.sources.dexScreener.ok, true);
    assert.equal(data.sources.rugCheck.ok, true);
    assert.equal(data.sources.jupiter.ok, true);
  } finally {
    await server.close();
  }
});

test('scan_solana_token takes a mint address and a second ticker', { timeout: 120000 }, async () => {
  const server = startServer();
  try {
    await handshake(server);

    const byMint = await server.request('tools/call', { name: 'scan_solana_token', arguments: { token: BONK } });
    assert.equal(byMint.result.structuredContent.resolvedFrom, 'mint');

    const sol = await server.request('tools/call', { name: 'scan_solana_token', arguments: { token: 'SOL' } });
    assert.equal(sol.result.isError, undefined, textOf(sol));
    const data = sol.result.structuredContent;
    assert.match(data.mint, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
    assert.equal(typeof data.price.usd, 'number');
    assert.ok(data.price.usd > 10);
  } finally {
    await server.close();
  }
});

test('an unknown ticker fails as a tool error, not a crash', { timeout: 60000 }, async () => {
  const server = startServer();
  try {
    await handshake(server);
    const call = await server.request('tools/call', {
      name: 'scan_solana_token',
      arguments: { token: UNKNOWN_TICKER },
    });
    assert.equal(call.result.isError, true);
    assert.match(textOf(call), /No Solana token found/);

    const stillAlive = await server.request('ping', {});
    assert.deepEqual(stillAlive.result, {});
  } finally {
    await server.close();
  }
});

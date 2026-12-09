// Merge the three feeds into one scan model, then render it as plain text for
// an MCP tool result. The model is the same shape the AutoCat CLI prints, so a
// number here is the number the site and the CLI show.

import { dexTokenPairs, rugReport } from './api.js';
import { loadJson } from './load-json.js';
import { resolveToken } from './resolve.js';

const SITE = 'https://autocatsol.com';
const TERMINAL = `${SITE}/ai.html`;
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const SOLANA = 'solana';

// Read (not import) the JSON so the file works on Node 18 and 20+ alike — and
// over fetch when the module itself came from a URL.
const scanSlugs = await loadJson(import.meta.url, '../data/scan-slugs.json');

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function pairKey(pair) {
  return pair.pairAddress || `${pair.dexId}:${pair.baseToken?.address}:${pair.quoteToken?.address}`;
}

const byLiquidity = (a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0);

// `null` means revoked, which is different from the field being absent — so no ??.
function authorityState(rug, key) {
  if (!rug || typeof rug !== 'object') return 'unknown';
  for (const source of [rug, rug.token]) {
    if (!source || typeof source !== 'object') continue;
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    const value = source[key];
    if (value === null || value === 'null') return 'revoked';
    if (value === undefined || value === '') return 'unknown';
    return 'active';
  }
  return 'unknown';
}

function riskLevel(score, rugged) {
  if (rugged) return 'high';
  if (!isNum(score)) return 'unknown';
  if (score >= 70) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

export function buildScan({ mint, symbol, name, source, jupiter, alternatives, dexPairs, rug, rugError, dexError, notes, elapsedMs }) {
  const solanaPairs = (dexPairs || []).filter((p) => p?.chainId === SOLANA);
  const seen = new Set();
  const basePairs = [];
  for (const pair of solanaPairs.sort(byLiquidity)) {
    if (pair.baseToken?.address !== mint) continue;
    const key = pairKey(pair);
    if (seen.has(key)) continue;
    seen.add(key);
    basePairs.push(pair);
  }

  const best = basePairs[0] || null;
  const totalLiquidity = basePairs.reduce((sum, p) => sum + (p.liquidity?.usd ?? 0), 0);
  const totalVolume = basePairs.reduce((sum, p) => sum + (p.volume?.h24 ?? 0), 0);
  const dexes = [...new Set(basePairs.map((p) => p.dexId).filter(Boolean))];

  const marketCaps = basePairs.map((p) => p.marketCap).filter(isNum);
  const fdvs = basePairs.map((p) => p.fdv).filter(isNum);
  // The deepest pool's market cap is the most reliable; max() picks up pools
  // that report an inflated supply for wrapped/double-counted tokens.
  let marketCap = isNum(best?.marketCap) ? best.marketCap : marketCaps.length ? Math.max(...marketCaps) : null;
  let marketCapSource = marketCap ? 'dexscreener' : null;
  if (marketCap === null && isNum(jupiter?.mcap) && jupiter.mcap > 0) {
    marketCap = jupiter.mcap;
    marketCapSource = 'jupiter';
  }

  let price = isNum(Number(best?.priceUsd)) ? Number(best.priceUsd) : null;
  if (price === null && isNum(jupiter?.usdPrice)) price = jupiter.usdPrice;

  const rugMeta = rug?.tokenMeta || {};
  const displaySymbol = best?.baseToken?.symbol || rugMeta.symbol || symbol || mint.slice(0, 6);
  const displayName = best?.baseToken?.name || rugMeta.name || name || null;

  const markets = Array.isArray(rug?.markets) ? rug.markets : [];
  // Weight locked LP USD by pool USD across RugCheck's pools — this reproduces
  // RugCheck's own aggregate lpLockedPct (checked against /report/summary).
  let lpLockedPct = null;
  {
    let poolUsd = 0;
    let lockedUsd = 0;
    for (const market of markets) {
      if (mint !== market?.mintA && mint !== market?.mintB) continue;
      const lp = market?.lp || {};
      const usd = (lp.baseUSD ?? 0) + (lp.quoteUSD ?? 0);
      if (!isNum(usd) || usd <= 0) continue;
      poolUsd += usd;
      lockedUsd += lp.lpLockedUSD ?? 0;
    }
    if (poolUsd > 0) lpLockedPct = (lockedUsd / poolUsd) * 100;
    else if (isNum(rug?.lpLockedPct)) lpLockedPct = rug.lpLockedPct;
  }

  const topHolders = Array.isArray(rug?.topHolders) ? rug.topHolders : [];
  const topHolderPct = isNum(topHolders[0]?.pct) ? topHolders[0].pct : null;

  const risks = (Array.isArray(rug?.risks) ? [...rug.risks] : [])
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .map((r) => ({ name: r.name || 'Risk', description: r.description || '', level: r.level || 'warn', score: r.score ?? null }));

  const rawScore = isNum(rug?.score_normalised) ? rug.score_normalised : isNum(rug?.score) ? rug.score : null;
  const rugged = rug?.rugged === true;

  const slug = String(displaySymbol).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const scanPage = slug && scanSlugs.includes(slug) ? `${SITE}/scan/${slug}.html` : null;

  return {
    ok: true,
    mint,
    symbol: displaySymbol,
    name: displayName,
    chain: SOLANA,
    resolvedFrom: source,
    price: {
      usd: price,
      change24h: isNum(best?.priceChange?.h24) ? best.priceChange.h24 : null,
      change1h: isNum(best?.priceChange?.h1) ? best.priceChange.h1 : null,
    },
    marketCap,
    marketCapSource,
    fdv: isNum(best?.fdv) ? best.fdv : fdvs.length ? Math.max(...fdvs) : null,
    volume24h: basePairs.length && totalVolume > 0 ? totalVolume : null,
    liquidityUsd: basePairs.length && totalLiquidity > 0 ? totalLiquidity : null,
    bestPoolLiquidityUsd: isNum(best?.liquidity?.usd) ? best.liquidity.usd : null,
    pairs: basePairs.length,
    dexes,
    bestPair: best
      ? { dexId: best.dexId || null, pairAddress: best.pairAddress || null, quote: best.quoteToken?.symbol || null, url: best.url || null }
      : null,
    authorities: { mint: authorityState(rug, 'mintAuthority'), freeze: authorityState(rug, 'freezeAuthority') },
    risk: {
      score: rawScore,
      level: rugError ? 'unknown' : riskLevel(rawScore, rugged),
      rugged,
      risks,
      lpLockedPct,
      topHolderPct,
      holders:
        isNum(rug?.totalHolders) && rug.totalHolders > 0
          ? rug.totalHolders
          : isNum(jupiter?.holderCount) && jupiter.holderCount > 0
            ? jupiter.holderCount
            : null,
      transferFeePct: isNum(rug?.transferFee?.pct) ? rug.transferFee.pct : null,
      tokenProgram: rug?.tokenProgram === TOKEN_2022 ? 'token-2022' : rug?.tokenProgram ? 'spl-token' : null,
      verified: Boolean(jupiter?.isVerified),
    },
    alternatives: alternatives || [],
    links: { terminal: TERMINAL, scanPage, dexscreener: best?.url || null, rugcheck: `https://rugcheck.xyz/tokens/${mint}` },
    sources: {
      dexScreener: dexError ? { ok: false, error: dexError } : { ok: true },
      rugCheck: rugError ? { ok: false, error: rugError } : { ok: true },
      jupiter: jupiter ? { ok: true } : { ok: false },
    },
    notes: notes || [],
    elapsedMs,
  };
}

// ---------------- plain-text rendering (MCP content: no ANSI, no bars) ----------------

const usd = (v, digits = 0) => {
  if (!isNum(v)) return null;
  const abs = Math.abs(v);
  if (abs >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(digits)}`;
};

const priceText = (v) => {
  if (!isNum(v)) return null;
  if (v >= 1) return `$${v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`;
  if (v >= 0.001) return `$${v.toFixed(6).replace(/0+$/, '')}`;
  // Memecoins: keep four significant digits after the leading zeros.
  const decimals = Math.min(18, Math.ceil(-Math.log10(v)) + 4);
  return `$${v.toFixed(decimals).replace(/0+$/, '')}`;
};

const int = (v) => (isNum(v) ? v.toLocaleString('en-US') : null);

const pct = (v, digits = 2) => (isNum(v) ? `${v > 0 ? '+' : ''}${v.toFixed(digits)}%` : null);

const authorityText = (state) =>
  state === 'revoked' ? 'revoked ✓' : state === 'active' ? 'ACTIVE ⚠ (can change supply / freeze)' : 'unknown';

function line(label, value) {
  if (value === null || value === undefined || value === '') return null;
  return `  ${label.padEnd(18)}${value}`;
}

export function renderScan(model) {
  const out = [];
  const title = model.name && model.name.toLowerCase() !== String(model.symbol).toLowerCase()
    ? `${model.symbol} — ${model.name}`
    : String(model.symbol);
  out.push(`${title}${model.risk.verified ? '  [Jupiter-verified]' : ''}`);
  out.push(`mint ${model.mint}`);
  if (model.resolvedFrom !== 'mint') out.push(`resolved from “${model.resolvedFrom === 'jupiter' ? 'ticker search' : 'DexScreener search'}”`);
  out.push('');

  out.push('PRICE & MARKET');
  const change24h = isNum(model.price.change24h)
    ? `${pct(model.price.change24h)} 24h` + (isNum(model.price.change1h) ? `  · ${pct(model.price.change1h)} 1h` : '')
    : null;
  for (const l of [
    line('price', isNum(model.price.usd) ? `${priceText(model.price.usd)}${change24h ? `   ${change24h}` : ''}` : 'n/a'),
    line('market cap', model.marketCap ? `${usd(model.marketCap)}${model.marketCapSource === 'jupiter' ? ' (Jupiter)' : ''}` : 'n/a'),
    line('FDV', model.fdv && model.marketCap && Math.abs(model.fdv - model.marketCap) / model.marketCap > 0.05 ? usd(model.fdv) : null),
    line(
      'liquidity',
      model.liquidityUsd
        ? `${usd(model.liquidityUsd)} across ${model.pairs} pair${model.pairs === 1 ? '' : 's'}${model.dexes.length ? ` (${model.dexes.slice(0, 3).join(', ')})` : ''}`
        : model.bestPair?.dexId === 'pumpfun'
          ? 'n/a (pump.fun bonding curve, no AMM pool yet)'
          : 'n/a',
    ),
    line('24h volume', model.volume24h ? usd(model.volume24h) : 'n/a'),
    line('holders', int(model.risk.holders) ?? 'n/a'),
  ]) if (l) out.push(l);
  out.push('');

  out.push('CONTRACT SAFETY');
  for (const l of [
    line('mint authority', authorityText(model.authorities.mint)),
    line('freeze authority', authorityText(model.authorities.freeze)),
    line('LP locked', isNum(model.risk.lpLockedPct) ? `${model.risk.lpLockedPct.toFixed(1)}%` : 'n/a'),
    line('top holder', isNum(model.risk.topHolderPct) ? `${model.risk.topHolderPct.toFixed(2)}%` : 'n/a'),
    line('transfer fee', isNum(model.risk.transferFeePct) && model.risk.transferFeePct > 0 ? `${model.risk.transferFeePct}% (Token-2022)` : null),
    line('token program', model.risk.tokenProgram === 'token-2022' ? 'Token-2022 (extensions possible)' : model.risk.tokenProgram === 'spl-token' ? 'SPL Token' : null),
  ]) if (l) out.push(l);
  out.push('');

  out.push('RISK (RugCheck)');
  const scoreText = isNum(model.risk.score) ? `${Math.round(model.risk.score)}/100` : 'n/a';
  out.push(line('risk score', `${scoreText}  ·  ${String(model.risk.level).toUpperCase()} RISK`));
  if (model.risk.rugged) out.push('  ✖ RugCheck flags this token as rugged');
  for (const risk of model.risk.risks.slice(0, 5)) {
    const text = risk.description ? `${risk.name} — ${risk.description}` : risk.name;
    out.push(`  ${risk.level === 'danger' ? '✖' : '⚠'} ${text}`);
  }
  if (!model.risk.risks.length && !model.risk.rugged) out.push('  ✓ no open risks reported by RugCheck');
  out.push('');

  for (const alt of model.alternatives.slice(0, 2)) {
    out.push(`note: another token uses this ticker — ${alt.symbol} ${alt.mint}${isNum(alt.mcap) ? ` (${usd(alt.mcap)} mcap)` : ''}`);
  }
  for (const note of model.notes || []) out.push(`note: ${note}`);
  if (!model.sources.dexScreener.ok) out.push(`warning: market data unavailable — ${model.sources.dexScreener.error}`);
  if (!model.sources.rugCheck.ok) out.push(`warning: RugCheck unavailable for this mint — ${model.sources.rugCheck.error}`);
  if (model.resolvedFrom !== 'mint' && model.alternatives.length) out.push('tip: pass the mint address to scan one exact token.');

  out.push('');
  out.push('LINKS');
  out.push(`  ${'full 176-tool report'.padEnd(21)}${TERMINAL}`);
  if (model.links.scanPage) out.push(`  ${`${String(model.symbol).slice(0, 14)} scan page`.padEnd(21)}${model.links.scanPage}`);
  if (model.links.dexscreener) out.push(`  ${'chart'.padEnd(21)}${model.links.dexscreener}`);
  out.push(`  ${'rugcheck'.padEnd(21)}${model.links.rugcheck}`);
  out.push('');
  out.push(`Read-only public data: DexScreener · RugCheck${model.sources.jupiter.ok ? ' · Jupiter' : ''}. Free, no API key, no wallet. Not financial advice.`);
  // Collapse the blank lines a missing block leaves behind.
  return out
    .filter((l) => l !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

/** Resolve → fetch both feeds in parallel → build the model. */
export async function scanToken(input, { timeoutMs = 25000 } = {}) {
  const started = Date.now();
  const resolved = await resolveToken(input);

  const withTimeout = (promise, label) =>
    Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs)),
    ]);

  const [dex, rug] = await Promise.all([
    withTimeout(dexTokenPairs(resolved.mint), 'DexScreener').catch((error) => ({ __error: error.message })),
    withTimeout(rugReport(resolved.mint), 'RugCheck').catch((error) => ({ __error: error.message })),
  ]);

  const dexError = dex?.__error ?? null;
  const rugError = rug?.__error ?? null;

  const model = buildScan({
    mint: resolved.mint,
    symbol: resolved.symbol,
    name: resolved.name,
    source: resolved.source,
    jupiter: resolved.jupiter,
    alternatives: resolved.alternatives,
    // dexTokenPairs() hands back the pairs array itself, not a wrapper object.
    dexPairs: dexError || !Array.isArray(dex) ? [] : dex,
    rug: rugError ? null : rug,
    rugError,
    dexError,
    notes: resolved.notes,
    elapsedMs: Date.now() - started,
  });

  // A mint that neither feed knows is usually a typo or a not-yet-trading token.
  if (!dexError && !rugError && !model.pairs && model.risk.score === null && !model.risk.holders) {
    model.notes.push('neither DexScreener nor RugCheck returned data for this mint — it may not be trading yet, or the address is wrong');
  }
  return model;
}

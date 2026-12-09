// Turn user input ("SOL", "$BONK", "DezXAZ8…263") into a Solana mint address.
// Same resolution order as the AutoCat CLI: Jupiter first (verification-aware),
// DexScreener search second, and never a guessed mint.

import { jupiterSearch, dexSearchPairs } from './api.js';

const BASE58_MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function looksLikeMint(value) {
  return BASE58_MINT.test(String(value ?? '').trim());
}

const cleanSymbol = (s) => String(s ?? '').replace(/^\$/, '').trim().toUpperCase();

function rankJupiter(a, b) {
  const verified = Number(Boolean(b.isVerified)) - Number(Boolean(a.isVerified));
  if (verified) return verified;
  const organic = (b.organicScore ?? 0) - (a.organicScore ?? 0);
  if (Math.abs(organic) > 1e-9) return organic;
  return (b.mcap ?? 0) - (a.mcap ?? 0);
}

function groupDexCandidates(pairs, wantedSymbol) {
  const groups = new Map();
  for (const pair of pairs) {
    if (pair?.chainId !== 'solana') continue;
    const base = pair.baseToken;
    if (!base?.address) continue;
    if (wantedSymbol && cleanSymbol(base.symbol) !== wantedSymbol) continue;
    const entry = groups.get(base.address) || {
      mint: base.address,
      symbol: base.symbol,
      name: base.name,
      pairs: 0,
      liquidity: 0,
      volume24h: 0,
    };
    entry.pairs += 1;
    entry.liquidity += pair.liquidity?.usd ?? 0;
    entry.volume24h += pair.volume?.h24 ?? 0;
    groups.set(base.address, entry);
  }
  return [...groups.values()].sort(
    (a, b) => b.pairs - a.pairs || b.volume24h - a.volume24h || b.liquidity - a.liquidity,
  );
}

/**
 * @returns {Promise<{mint:string, symbol:(string|null), name:(string|null),
 *   source:'mint'|'jupiter'|'dexscreener', jupiter:(object|null), alternatives:array, notes:array}>}
 */
export async function resolveToken(input) {
  const raw = String(input ?? '').trim();
  if (!raw) {
    const error = new Error('No token given. Pass a ticker (BONK), $ticker or a mint address.');
    error.code = 'NO_INPUT';
    throw error;
  }

  if (looksLikeMint(raw)) {
    return { mint: raw, symbol: null, name: null, source: 'mint', jupiter: null, alternatives: [], notes: [] };
  }

  const wanted = cleanSymbol(raw);
  const notes = [];

  let jupiter = null;
  let alternatives = [];
  try {
    const list = await jupiterSearch(raw.replace(/^\$/, ''));
    const exact = list.filter((t) => cleanSymbol(t.symbol) === wanted && t.id);
    const pool = exact.length ? exact : list.filter((t) => t.id);
    pool.sort(rankJupiter);
    jupiter = pool[0] ?? null;
    const floor = Math.max(1000, (jupiter?.mcap ?? 0) * 0.01);
    alternatives = exact
      .filter((t) => jupiter && t.id !== jupiter.id && (t.mcap ?? 0) >= floor)
      .sort(rankJupiter)
      .slice(0, 2)
      .map((t) => ({ mint: t.id, symbol: t.symbol, name: t.name, mcap: t.mcap ?? null }));
  } catch (error) {
    notes.push(`Jupiter search failed (${error.message})`);
  }

  if (jupiter?.id) {
    return {
      mint: jupiter.id,
      symbol: jupiter.symbol ?? raw,
      name: jupiter.name ?? null,
      source: 'jupiter',
      jupiter,
      alternatives,
      notes,
    };
  }

  try {
    const pairs = await dexSearchPairs(raw.replace(/^\$/, ''));
    const candidates = groupDexCandidates(pairs, wanted);
    const fallback = candidates.length ? candidates : groupDexCandidates(pairs, null);
    if (fallback.length) {
      const best = fallback[0];
      return {
        mint: best.mint,
        symbol: best.symbol ?? raw,
        name: best.name ?? null,
        source: 'dexscreener',
        jupiter: null,
        alternatives: fallback.slice(1, 3).map(({ mint, symbol, name }) => ({ mint, symbol, name })),
        notes,
      };
    }
  } catch (error) {
    notes.push(`DexScreener search failed (${error.message})`);
  }

  const error = new Error(`No Solana token found for “${raw}”. Try the mint address instead.`);
  error.code = 'NOT_FOUND';
  error.notes = notes;
  throw error;
}

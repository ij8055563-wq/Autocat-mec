// Thin wrappers over the free, public, key-less Solana APIs this server uses.
// Node 18.17+ built-in fetch only — no dependencies, no API key, no wallet.
//
// Same three feeds the AutoCat CLI and autocatsol.com read:
//   Jupiter token search  → ticker → mint resolution
//   DexScreener           → price, liquidity, market cap, volume, pairs
//   RugCheck              → mint/freeze authority, risk score, holders, LP

const VERSION = '1.0.1';
const USER_AGENT = `autocat-mcp/${VERSION} (+https://autocatsol.com/ai.html)`;

// Both DexScreener routes share one base, kept as a plain constant so the two
// path suffixes below cannot drift apart.
const DEXSCREENER_BASE = 'https://api.dexscreener.com/latest/dex';

export const ENDPOINTS = {
  jupiterSearch: 'https://lite-api.jup.ag/tokens/v2/search?query=',
  dexToken: `${DEXSCREENER_BASE}/tokens/`,
  dexSearch: `${DEXSCREENER_BASE}/search?q=`,
  rugReport: 'https://api.rugcheck.xyz/v1/tokens/',
};

export class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getJson(url, { timeout = 12000, retries = 1 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { accept: 'application/json', 'user-agent': USER_AGENT },
      });
      if (!res.ok) throw new HttpError(`HTTP ${res.status} for ${url}`, res.status);
      return await res.json();
    } catch (error) {
      lastError = error;
      const retryable =
        error.name === 'AbortError' ||
        error.status === 429 ||
        (error.status >= 500 && error.status < 600);
      if (!retryable || attempt === retries) throw normalize(error, url);
      await sleep(600 + attempt * 400);
    } finally {
      clearTimeout(timer);
    }
  }
  throw normalize(lastError, url);
}

function normalize(error, url) {
  if (error instanceof HttpError) return error;
  if (error?.name === 'AbortError') return new HttpError(`Timed out: ${url}`, null);
  return new HttpError(`${error?.message ?? String(error)} (${url})`, null);
}

/** Jupiter token search — the ticker → mint resolver. */
export async function jupiterSearch(query) {
  const data = await getJson(ENDPOINTS.jupiterSearch + encodeURIComponent(query));
  return Array.isArray(data) ? data : [];
}

/** DexScreener — every pair a mint trades in, across DEXes. */
export async function dexTokenPairs(mint) {
  const data = await getJson(ENDPOINTS.dexToken + encodeURIComponent(mint));
  return Array.isArray(data?.pairs) ? data.pairs : [];
}

/** DexScreener free-text search — fallback resolver. */
export async function dexSearchPairs(query) {
  const data = await getJson(ENDPOINTS.dexSearch + encodeURIComponent(query));
  return Array.isArray(data?.pairs) ? data.pairs : [];
}

/** RugCheck full report — authorities, risk score, holders, LP, markets. */
export async function rugReport(mint) {
  return getJson(ENDPOINTS.rugReport + encodeURIComponent(mint) + '/report', { timeout: 20000 });
}

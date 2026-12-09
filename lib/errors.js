// Recognise a Solana transaction/program error and point at the matching
// autocatsol.com/errors page. The catalogue is generated from those pages, so
// every link here is a page that exists.

import { readFileSync } from 'node:fs';

export const CATALOG = JSON.parse(readFileSync(new URL('../data/errors.json', import.meta.url), 'utf8'));

const CODE_WORDS = /(?:custom program error|anchorerror|anchor error|error|code|err)\s*[:=#]?\s*/i;

// Wrapper phrases ride along with the real cause, so they only add a little.
const GENERIC_KEYWORDS = new Set([
  'simulation failed',
  'transaction simulation failed',
  'error processing instruction',
  'failed to complete',
  'failed to fetch',
  'network error',
  'rejected the request',
  'custom program error',
]);

function normalize(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function codeHit(text, code) {
  if (/^0x/i.test(code)) {
    const hex = code.slice(2).replace(/^0+/, '') || '0';
    return new RegExp(`\\b0x0*${hex}\\b`, 'i').test(text);
  }
  const n = String(Number(code));
  if (new RegExp(CODE_WORDS.source + `0*${n}\\b`, 'i').test(text)) return true;
  // A bare 3+ digit number is specific enough to be the code (6001, 3012, 429).
  if (n.length >= 3) return new RegExp(`(^|[^0-9.])${n}($|[^0-9])`).test(text);
  return false;
}

/** Score every catalogue entry against the text. */
export function matchErrors(input) {
  const text = normalize(input);
  if (!text) return [];

  const scored = [];
  for (const entry of CATALOG.entries) {
    let score = 0;
    let exact = false;

    if (text.includes(entry.slug.replace(/-/g, ' ')) || text.includes(entry.slug)) {
      score += 12;
      exact = true;
    }
    // An explicit error code beats a wrapper phrase: "Transaction simulation
    // failed: ... 0x1771" is a slippage error wearing a simulation toast.
    for (const code of entry.codes) {
      if (codeHit(text, code)) {
        score += 20;
        exact = true;
      }
    }
    for (const keyword of entry.keywords) {
      if (!keyword || !text.includes(keyword)) continue;
      if (GENERIC_KEYWORDS.has(keyword)) score += 1;
      else score += keyword.length >= 20 ? 4 : keyword.length >= 12 ? 3 : 2;
    }
    // One wrapper phrase alone is not an identification.
    if (score >= 2) scored.push({ entry, score, exact });
  }

  scored.sort((a, b) => b.score - a.score || b.entry.slug.localeCompare(a.entry.slug));
  return scored.slice(0, 8).map(({ entry, score, exact }) => ({
    slug: entry.slug,
    title: entry.title,
    summary: entry.summary,
    fix: entry.fix,
    url: entry.url,
    confidence: exact ? 'high' : score >= 3 ? 'medium' : 'low',
    score,
  }));
}

export function renderErrorHints(input, matches, { limit = 3 } = {}) {
  const picked = matches.slice(0, limit);
  if (!picked.length) {
    return [
      `No known Solana error matched “${String(input).slice(0, 120)}”.`,
      '',
      'The most reliable hint is the log line, not the toast: in a wallet open the transaction',
      'details, and with @solana/web3.js read `error.logs` from the SendTransactionError.',
      '',
      `All ${CATALOG.count} decoded errors: ${CATALOG.index}`,
      'A common first step: run the token in question through scan_solana_token (mint authority,',
      'freeze authority and RugCheck flags explain a lot of "transaction failed" toasts).',
    ].join('\n');
  }

  const out = [`${picked.length} match${picked.length === 1 ? '' : 'es'} in ${CATALOG.count} known Solana errors.`, ''];
  picked.forEach((m, i) => {
    out.push(`${i + 1}) ${m.title}   [${m.confidence} confidence]`);
    if (m.summary) out.push(`   What it means: ${m.summary}`);
    out.push(`   Fix: ${m.fix}`);
    out.push(`   ${m.url}`);
    out.push('');
  });
  if (matches.length > picked.length) {
    out.push(`Also possible: ${matches.slice(picked.length).map((m) => m.slug).join(', ')}`);
  }
  out.push(`All ${CATALOG.count} decoded errors: ${CATALOG.index}`);
  return out.join('\n');
}

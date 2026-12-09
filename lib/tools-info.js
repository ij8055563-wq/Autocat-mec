// What autocatsol.com actually offers, for agents that need to point a human
// somewhere useful: 176 free tools (bot commands + browser desks), the CLI, the
// embeddable widget, the badge and the error library.
//
// data/tools.json is generated from the live site (index.html + the Live 19
// desk), so the suite names and tool names are the ones the site renders.

import { readFileSync } from 'node:fs';

import { CATALOG } from './errors.js';

export const TOOLS = JSON.parse(readFileSync(new URL('../data/tools.json', import.meta.url), 'utf8'));

export const SITE = 'https://autocatsol.com';

export const LINKS = {
  home: `${SITE}/`,
  terminal: `${SITE}/ai.html`,
  cli: `${SITE}/cli.html`,
  embed: `${SITE}/embed.html`,
  badge: `${SITE}/badge/index.html`,
  errors: `${SITE}/errors/`,
  scans: `${SITE}/scan/`,
  bot: 'https://t.me/autocat_sol_ai_bot',
  github: 'https://github.com/ij8055563-wq/auto-cat',
  cliTarball: 'https://github.com/ij8055563-wq/auto-cat/releases/download/cli-v1.0/autocat-scan-1.0.0.tgz',
};

const SUITE_ALIASES = {
  forensic: 0, forensics: 0, token: 0, authority: 0, holder: 0,
  liquidity: 1, pool: 1, depth: 1, slippage: 1,
  momentum: 2, volume: 2, flow: 2, velocity: 2,
  whale: 3, wallet: 3, cluster: 3, holderbehaviour: 3,
  security: 4, contract: 4, honeypot: 4, token2022: 4,
  execution: 5, trading: 5, position: 5, math: 5,
  valuation: 6, mcap: 6, target: 6, multiple: 6,
  network: 7, rpc: 7, fee: 7, microstructure: 7,
  portfolio: 8, risk: 8, drawdown: 8,
  export: 9, alert: 9, benchmark: 9, report: 9,
};

function resolveSuite(input) {
  const raw = String(input ?? '').trim().toLowerCase();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const idx = Number(raw);
    // People count suites 1-10; the data is 0-indexed. Accept both.
    return TOOLS.suites.find((s) => s.id === idx - 1) ?? TOOLS.suites.find((s) => s.id === idx) ?? null;
  }
  const byName = TOOLS.suites.find((s) => s.name.toLowerCase().includes(raw));
  if (byName) return byName;
  const alias = Object.entries(SUITE_ALIASES).find(([word]) => raw.includes(word));
  return alias ? TOOLS.suites[alias[1]] : null;
}

/** Filter the 100 suite desks by suite name/number and/or a keyword. */
export function findTools({ suite, query } = {}) {
  const wanted = resolveSuite(suite);
  const q = String(query ?? '').trim().toLowerCase();
  const pools = wanted ? [wanted] : TOOLS.suites;
  const hits = [];
  for (const s of pools) {
    for (const name of s.tools) {
      if (!q || name.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)) {
        hits.push({ suite: s.name, tool: name });
      }
    }
  }
  return { suite: wanted, hits };
}

export function renderToolsInfo({ suite, query } = {}) {
  const { suite: picked, hits } = findTools({ suite, query });
  const { total, breakdown } = TOOLS;
  const out = [];

  out.push(`AutoCat — ${total} free Solana tools, no signup, no API key`);
  out.push(`  ${breakdown.botCommandsWithCard} Telegram bot commands + ${breakdown.browserDesks} browser desks in the ${total}-tool terminal.`);
  out.push(`  Everything is read-only and runs on free public feeds (DexScreener, RugCheck, Jupiter, GeckoTerminal, Solana RPC).`);
  out.push('');

  if (picked) {
    out.push(`SUITE — ${picked.name}`);
    if (picked.desc) out.push(`  ${picked.desc}`);
    out.push('');
    hits.forEach((h, i) => out.push(`  ${String(i + 1).padStart(2)}. ${h.tool}`));
    out.push('');
  } else if (query) {
    out.push(`MATCHES for “${query}” (${hits.length})`);
    if (!hits.length) out.push('  none — try a suite name or a shorter word');
    for (const h of hits.slice(0, 40)) out.push(`  · ${h.tool}   [${h.suite}]`);
    if (hits.length > 40) out.push(`  … ${hits.length - 40} more; add a suite to narrow it`);
    out.push('');
  } else {
    out.push('THE TEN LIVE 19 DESK SUITES (10 tools each, paste one CA and every card reads it)');
    for (const s of TOOLS.suites) {
      out.push(`  ${s.name}`);
      out.push(`     ${s.desc}`);
      out.push(`     ${s.tools.join(' · ')}`);
    }
    out.push('');
  }

  if (!picked && !query) {
    out.push(`BOT — @autocat_sol_ai_bot (${breakdown.botCommands} commands, ${breakdown.botCommandsWithCard} carded on the site)`);
    out.push(`  ${TOOLS.botCommands.map((c) => c.split(' ')[0]).join(' · ')}`);
    out.push('');
  }

  out.push('WHERE THEY RUN');
  out.push(`  browser terminal (all ${total})   ${LINKS.terminal}`);
  out.push(`  Telegram bot                ${LINKS.bot}`);
  out.push(`  per-token scan pages        ${LINKS.scans}`);
  out.push('');
  out.push('SHIP IT SOMEWHERE');
  out.push(`  CLI — autocat-scan, zero deps, no key, MIT (${LINKS.cli})`);
  out.push(`    npx ${LINKS.cliTarball} BONK`);
  out.push(`    autocat-scan SOL --json | jq '.risk.score, .authorities'`);
  out.push(`  Embed widget — one iframe, no signup (${LINKS.embed})`);
  out.push(`    <iframe src="${LINKS.embed}" width="100%" height="480" style="border:1px solid #1B2233;border-radius:16px;max-width:560px" title="AutoCat — free 1-second Solana token scan" loading="lazy"></iframe>`);
  out.push(`  Badge — 3 SVGs for a README or footer (${LINKS.badge})`);
  out.push(`    /badge/badge-green.svg · /badge/badge-dark.svg · /badge/badge-light.svg`);
  out.push('');
  out.push(`Error library — ${CATALOG.count} decoded Solana errors: ${LINKS.errors}`);
  out.push('Read-only, free public data, not financial advice.');

  return {
    text: out.join('\n'),
    payload: {
      site: SITE,
      total,
      breakdown,
      suites: (picked ? [picked] : TOOLS.suites).map((s) => ({ id: s.id, name: s.name, desc: s.desc, tools: s.tools })),
      matches: query ? hits.slice(0, 100) : [],
      botCommands: TOOLS.botCommands,
      links: LINKS,
    },
  };
}

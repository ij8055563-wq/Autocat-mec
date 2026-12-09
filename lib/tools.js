// The three MCP tools. Each one is read-only and answers from free public data.

import { scanToken, renderScan } from './scan.js';
import { renderToolsInfo } from './tools-info.js';
import { CATALOG, matchErrors, renderErrorHints } from './errors.js';

const SCAN_DESCRIPTION = [
  'Scan any Solana token by ticker ($BONK, BONK), symbol or mint address.',
  'Returns live price and 24h change, market cap, FDV, liquidity, 24h volume, holder count,',
  'mint authority and freeze authority (revoked or active), LP locked %, top-holder %, Token-2022',
  'transfer fee, and the RugCheck risk score with its open risk flags.',
  'Use it whenever someone asks whether a Solana token is safe, what it is worth, or what its',
  'contract can still do; also useful before explaining a failed swap on that token.',
  'Read-only: no wallet, no key, no signing. Data comes from DexScreener, RugCheck and Jupiter.',
  'Takes about 1-3 seconds; RugCheck reports for large tokens are several MB.',
].join(' ');

const TOOLS_INFO_DESCRIPTION = [
  'Describe what autocatsol.com offers so you can point a human at the right free tool: the 176-tool',
  'free suite (Telegram bot commands plus browser desks), the ten Live 19 suites with their tools,',
  'the autocat-scan CLI, the embeddable widget snippet, the README badge, and the error library.',
  'Use it when someone asks what free Solana tools exist, where to run a check without paying for a',
  'terminal, how to embed a scanner on their own site, or which suite covers a topic (liquidity,',
  'whales, security, execution math, valuation, network, portfolio, export).',
  'Filter with suite (name, number 1-10 or a keyword such as "liquidity") or query (a tool name).',
].join(' ');

const ERROR_DESCRIPTION = [
  'Explain a Solana transaction or program error and give the fix, matched against 50 decoded errors',
  'on autocatsol.com/errors (Custom program error 0x1, slippage 6001 / 0x1771, blockhash not found,',
  'Anchor 2000/2002/2006/2019/3002, account not initialized 3012, insufficient lamports for rent,',
  'transaction too large, compute budget exceeded, Token-2022 extensions, wallet errors, RPC 403/429/504,',
  'Jito bundles, pump.fun failures and more).',
  'Pass the log line or the toast text as-is; program logs give the best match. Returns what it means,',
  'the fix, and the matching page link. Use it when a swap, mint or send fails and the reason is unclear.',
].join(' ');

export const TOOLS = [
  {
    name: 'scan_solana_token',
    title: 'Scan a Solana token',
    description: SCAN_DESCRIPTION,
    inputSchema: {
      type: 'object',
      properties: {
        token: {
          type: 'string',
          description: 'Ticker such as BONK or $BONK, or a base58 mint address (32-44 chars).',
          minLength: 1,
        },
      },
      required: ['token'],
      additionalProperties: false,
    },
    annotations: { title: 'Scan a Solana token', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async handler(args) {
      const token = String(args?.token ?? '').trim();
      if (!token) {
        return { isError: true, content: [{ type: 'text', text: 'No token given. Pass a ticker (BONK) or a mint address.' }] };
      }
      try {
        const model = await scanToken(token);
        return {
          content: [{ type: 'text', text: renderScan(model) }],
          structuredContent: model,
        };
      } catch (error) {
        const lines = [`Could not scan “${token}”: ${error.message}`];
        for (const note of error.notes ?? []) lines.push(`note: ${note}`);
        lines.push('Tip: pass the mint address to skip ticker resolution, e.g. DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 (BONK).');
        return { isError: true, content: [{ type: 'text', text: lines.join('\n') }] };
      }
    },
  },
  {
    name: 'get_autocat_tools_info',
    title: 'AutoCat free tools, CLI and widget',
    description: TOOLS_INFO_DESCRIPTION,
    inputSchema: {
      type: 'object',
      properties: {
        suite: {
          type: 'string',
          description: 'Optional suite filter: name ("Liquidity & Pool Depth Lab"), number 1-10, or a keyword ("whale", "security").',
        },
        query: {
          type: 'string',
          description: 'Optional word to find in tool names, e.g. "honeypot", "mcap", "alert".',
        },
      },
      additionalProperties: false,
    },
    annotations: { title: 'AutoCat free tools, CLI and widget', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    async handler(args) {
      const { text, payload } = renderToolsInfo({ suite: args?.suite, query: args?.query });
      return { content: [{ type: 'text', text }], structuredContent: payload };
    },
  },
  {
    name: 'check_solana_error_hint',
    title: 'Decode a Solana error',
    description: ERROR_DESCRIPTION,
    inputSchema: {
      type: 'object',
      properties: {
        error: {
          type: 'string',
          description: 'The error text, toast or log line exactly as it appeared (code numbers help).',
          minLength: 1,
        },
        limit: { type: 'integer', description: 'How many matches to explain (1-5, default 3).', minimum: 1, maximum: 5 },
      },
      required: ['error'],
      additionalProperties: false,
    },
    annotations: { title: 'Decode a Solana error', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    async handler(args) {
      const error = String(args?.error ?? '').trim();
      if (!error) {
        return { isError: true, content: [{ type: 'text', text: 'No error text given. Paste the log line or toast.' }] };
      }
      const limit = Math.min(5, Math.max(1, Number(args?.limit) || 3));
      const matches = matchErrors(error);
      return {
        content: [{ type: 'text', text: renderErrorHints(error, matches, { limit }) }],
        structuredContent: { query: error, matches: matches.slice(0, limit), alternatives: matches.slice(limit).map((m) => m.slug), library: 'https://autocatsol.com/errors/', librarySize: CATALOG.count },
      };
    },
  },
];

export const TOOL_MAP = new Map(TOOLS.map((tool) => [tool.name, tool]));

/** The wire shape: schemas and annotations only, no handler. */
export const TOOL_DEFINITIONS = TOOLS.map(({ handler, ...rest }) => rest);

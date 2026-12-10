#!/usr/bin/env node
// autocat-scan — the same scan the MCP tool returns, on the command line.
//
//   autocat-scan BONK              price, liquidity, authorities, RugCheck score
//   autocat-scan <mint> --json     the structured model as JSON
//   autocat-scan --version         autocat-scan 1.0.1
//
// This is the command that Scoop and Homebrew install (bucket/autocat-scan.json,
// Formula/autocat-scan.rb). The MCP server itself is `autocat-mcp` (index.js) —
// this file only renders the report, so a terminal user never has to speak
// JSON-RPC. Zero dependencies, no API key, read-only.

import { scanToken, renderScan } from '../lib/scan.js';
import { loadJson } from '../lib/load-json.js';

const pkg = await loadJson(import.meta.url, '../package.json');
const argv = process.argv.slice(2);
const has = (...names) => names.some((n) => argv.includes(n));
const token = argv.find((arg) => !arg.startsWith('-'));

const USAGE = [
  `autocat-scan ${pkg.version} — a free, read-only Solana token scan in your terminal`,
  '',
  'Usage:',
  '  autocat-scan <ticker|mint>            scan one token (eg. BONK, $BONK, DezXAZ8z7…)',
  '  autocat-scan <ticker|mint> --json     the structured model as JSON',
  '  autocat-scan --version                print the version and exit',
  '',
  'Reads DexScreener, RugCheck and Jupiter. No API key, no wallet, no signup.',
  'MCP server (Claude Desktop, Cursor, Windsurf): autocat-mcp',
  'Docs: https://autocatsol.com/ai.html',
].join('\n');

if (has('-h', '--help')) {
  process.stdout.write(`${USAGE}\n`);
  process.exit(0);
}

if (has('-v', '--version')) {
  process.stdout.write(`autocat-scan ${pkg.version}\n`);
  process.exit(0);
}

if (!token) {
  process.stderr.write(`${USAGE}\n\nNo token given. Try: autocat-scan BONK\n`);
  process.exit(1);
}

try {
  const model = await scanToken(token);
  if (has('--json')) {
    process.stdout.write(`${JSON.stringify(model, null, 2)}\n`);
  } else {
    process.stdout.write(`${renderScan(model)}\n`);
  }
} catch (error) {
  process.stderr.write(`Could not scan “${token}”: ${error.message}\n`);
  for (const note of error.notes ?? []) process.stderr.write(`note: ${note}\n`);
  process.stderr.write('Tip: pass the mint address to skip ticker resolution, e.g. DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263 (BONK).\n');
  process.exit(1);
}

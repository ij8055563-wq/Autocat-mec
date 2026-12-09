#!/usr/bin/env node
// autocat-mcp — a free, read-only Solana MCP server for Claude Desktop, Cursor
// and Windsurf. Zero dependencies, no API key, no wallet.
//
//   "mcpServers": { "autocat": { "command": "node", "args": ["/path/to/autocat-mcp/index.js"] } }
//
// Tools: scan_solana_token · get_autocat_tools_info · check_solana_error_hint

import { startStdioServer, SERVER_INFO } from './lib/server.js';
import { TOOL_DEFINITIONS } from './lib/tools.js';

const argv = process.argv.slice(2);
const has = (...names) => names.some((n) => argv.includes(n));

if (has('-h', '--help')) {
  process.stdout.write(
    [
      'autocat-mcp ' + SERVER_INFO.version + ' — free Solana MCP server (stdio, zero dependencies)',
      '',
      'Usage:',
      '  node index.js            run the MCP server on stdin/stdout (what Claude Desktop and Cursor launch)',
      '  node index.js --tools    print the tool list as JSON and exit',
      '  node index.js --version  print the version and exit',
      '',
      'Tools:',
      ...TOOL_DEFINITIONS.map((t) => `  ${t.name.padEnd(26)}${t.title}`),
      '',
      'Docs: https://autocatsol.com/ai.html · https://autocatsol.com/cli.html',
    ].join('\n') + '\n',
  );
  process.exit(0);
}

if (has('-v', '--version')) {
  process.stdout.write(`${SERVER_INFO.name} ${SERVER_INFO.version}\n`);
  process.exit(0);
}

if (has('--tools')) {
  process.stdout.write(`${JSON.stringify({ tools: TOOL_DEFINITIONS }, null, 2)}\n`);
  process.exit(0);
}

// A runtime that was started with --allow-net only (the URL one-liner in the
// README) refuses env reads by throwing; that must not take the server down.
const envDebug = (() => {
  try {
    return process.env.AUTOCAT_MCP_DEBUG === '1';
  } catch {
    return false;
  }
})();

const debug = has('--debug') || envDebug;

startStdioServer({ debug });

process.on('uncaughtException', (error) => {
  process.stderr.write(`[autocat-mcp] uncaught: ${error?.stack ?? error}\n`);
});
process.on('unhandledRejection', (reason) => {
  process.stderr.write(`[autocat-mcp] unhandled rejection: ${reason}\n`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => process.exit(0));
}

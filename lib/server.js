// MCP over stdio: one JSON-RPC 2.0 message per line on stdin/stdout, which is
// what Claude Desktop, Cursor and Windsurf speak when they launch a server.
// Nothing but protocol messages may reach stdout — logs go to stderr.

import { createInterface } from 'node:readline';

import { TOOL_DEFINITIONS, TOOL_MAP } from './tools.js';

export const SERVER_INFO = { name: 'autocat-mcp', title: 'AutoCat Solana MCP', version: '1.0.0' };

const SUPPORTED_PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const DEFAULT_PROTOCOL = '2025-06-18';

const INSTRUCTIONS = [
  'Free, read-only Solana research from autocatsol.com. Three tools:',
  'scan_solana_token (price, liquidity, market cap, mint/freeze authority, RugCheck score),',
  'get_autocat_tools_info (the 176 free tools, CLI and embed widget),',
  'check_solana_error_hint (50 decoded Solana errors with fixes).',
  'No API key, no wallet, no signing — nothing here can move funds or change state.',
].join(' ');

const ERROR_CODES = { PARSE: -32700, INVALID_REQUEST: -32600, METHOD_NOT_FOUND: -32601, INVALID_PARAMS: -32602, INTERNAL: -32603 };

export function startStdioServer({ input = process.stdin, output = process.stdout, log = process.stderr, debug = false } = {}) {
  const cancelled = new Set();
  const note = (...parts) => {
    if (debug) log.write(`[autocat-mcp] ${parts.join(' ')}\n`);
  };

  const write = (message) => {
    if (!output.writable) return;
    output.write(`${JSON.stringify(message)}\n`);
  };

  const reply = (id, result) => {
    if (id === undefined || id === null) return; // a notification never gets a reply
    if (cancelled.delete(id)) return;
    write({ jsonrpc: '2.0', id, result });
  };

  const fail = (id, code, message, data) => {
    // undefined = a notification, which never gets an error back; null must still be answered.
    if (id === undefined) return;
    if (cancelled.delete(id)) return;
    const error = { code, message };
    if (data !== undefined) error.data = data;
    write({ jsonrpc: '2.0', id, error });
  };

  async function handleCall(params, id) {
    const name = params?.name;
    const tool = TOOL_MAP.get(name);
    if (!tool) {
      fail(id, ERROR_CODES.INVALID_PARAMS, `Unknown tool: ${String(name)}`, { tools: TOOL_DEFINITIONS.map((t) => t.name) });
      return;
    }
    const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    try {
      const result = await tool.handler(args);
      reply(id, {
        content: result.content ?? [],
        ...(result.structuredContent ? { structuredContent: result.structuredContent } : {}),
        ...(result.isError ? { isError: true } : {}),
      });
      note('tools/call', name, 'done');
    } catch (error) {
      // A tool that throws is still a valid tool result: the model should see the reason.
      reply(id, { content: [{ type: 'text', text: `${name} failed: ${error?.message ?? String(error)}` }], isError: true });
      note('tools/call', name, 'threw', error?.message ?? '');
    }
  }

  async function handle(message, id) {
    const method = message?.method;
    switch (method) {
      case 'initialize': {
        const asked = message?.params?.protocolVersion;
        const protocolVersion = SUPPORTED_PROTOCOLS.includes(asked) ? asked : DEFAULT_PROTOCOL;
        reply(id, {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        });
        return;
      }
      case 'ping':
        reply(id, {});
        return;
      case 'tools/list':
        reply(id, { tools: TOOL_DEFINITIONS });
        return;
      case 'tools/call':
        await handleCall(message?.params, id);
        return;
      // Advertised as empty rather than unsupported so strict clients stay quiet.
      case 'resources/list':
        reply(id, { resources: [] });
        return;
      case 'resources/templates/list':
        reply(id, { resourceTemplates: [] });
        return;
      case 'prompts/list':
        reply(id, { prompts: [] });
        return;
      default:
        if (id === undefined || id === null) {
          // notifications/initialized, notifications/cancelled, and anything else silent
          if (method === 'notifications/cancelled') {
            const target = message?.params?.requestId;
            if (target !== undefined) cancelled.add(target);
          }
          return;
        }
        fail(id, ERROR_CODES.METHOD_NOT_FOUND, `Method not found: ${String(method)}`);
    }
  }

  async function dispatch(raw, id) {
    try {
      const message = JSON.parse(raw);
      if (Array.isArray(message)) {
        if (!message.length) {
          fail(id ?? null, ERROR_CODES.INVALID_REQUEST, 'Empty batch');
          return;
        }
        for (const item of message) await handle(item, item?.id);
        return;
      }
      if (!message || typeof message !== 'object') {
        fail(id ?? null, ERROR_CODES.INVALID_REQUEST, 'Expected a JSON-RPC object');
        return;
      }
      await handle(message, message.id);
    } catch (error) {
      if (error instanceof SyntaxError) {
        write({ jsonrpc: '2.0', id: id ?? null, error: { code: ERROR_CODES.PARSE, message: `Parse error: ${error.message}` } });
        return;
      }
      fail(id ?? null, ERROR_CODES.INTERNAL, `Internal error: ${error?.message ?? String(error)}`);
    }
  }

  const inFlight = new Set();
  const rl = createInterface({ input, crlfDelay: Infinity, terminal: false });

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    // Each message is answered by its own id, so runs can overlap — a slow scan
    // must not hold up a ping or a cancellation.
    const run = dispatch(trimmed, undefined).catch((error) => {
      note('dispatch error', error?.message ?? String(error));
    });
    inFlight.add(run);
    run.finally(() => inFlight.delete(run));
  });

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    Promise.allSettled([...inFlight]).then(() => {
      note('stdin closed, exiting');
      process.exitCode = 0;
    });
  };
  rl.on('close', finish);
  input.on?.('end', finish);

  note('ready — 3 tools on stdio');
  return { close: () => rl.close() };
}

// Spawn the real server the way Claude Desktop does and talk JSON-RPC to it.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const SERVER = fileURLToPath(new URL('../index.js', import.meta.url));

export function startServer({ args = [], env = {} } = {}) {
  const child = spawn(process.execPath, [SERVER, ...args], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, ...env },
  });

  const pending = new Map();
  const listeners = new Set();
  const seen = [];
  let nextId = 1;

  createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return; // stray non-protocol output would itself be a bug, caught by the stdout test
    }
    seen.push(message);
    for (const listener of [...listeners]) listener(message);
    if (message.id !== undefined && pending.has(message.id)) {
      const resolve = pending.get(message.id);
      pending.delete(message.id);
      resolve(message);
    }
  });

  const stderr = [];
  createInterface({ input: child.stderr }).on('line', (line) => stderr.push(line));

  function request(method, params, { timeout = 45000 } = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`timed out after ${timeout}ms waiting for ${method}`));
      }, timeout);
      pending.set(id, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  function notify(method, params) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  }

  /** Write raw bytes to the server's stdin (for malformed-input tests). */
  function raw(text) {
    child.stdin.write(`${text}\n`);
  }

  /** Resolve with the first message that matches, whatever its id. */
  function waitFor(predicate, { timeout = 8000 } = {}) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        listeners.delete(listener);
        reject(new Error('timed out waiting for a matching message'));
      }, timeout);
      const listener = (message) => {
        if (!predicate(message)) return;
        clearTimeout(timer);
        listeners.delete(listener);
        resolve(message);
      };
      listeners.add(listener);
    });
  }

  async function close() {
    child.stdin.end();
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        resolve();
      }, 3000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  return { child, request, notify, raw, waitFor, close, seen, stderr };
}

/** initialize + notifications/initialized, the handshake every client sends first. */
export async function handshake(server, protocolVersion = '2025-06-18') {
  const init = await server.request('initialize', {
    protocolVersion,
    capabilities: {},
    clientInfo: { name: 'autocat-mcp-test', version: '0.0.0' },
  });
  server.notify('notifications/initialized');
  return init;
}

export function textOf(message) {
  return (message?.result?.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
}

// Offline tests for the installed command: `autocat-scan` is what Scoop and
// Homebrew put on PATH, so its flags must work from any platform without a
// network call. A live scan is covered by stdio.test.js (same scanToken path).

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/autocat-scan.js', import.meta.url));
const PKG = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });

test('autocat-scan --version prints the package version', () => {
  const out = run('--version');
  assert.equal(out.status, 0);
  assert.equal(out.stdout.trim(), `autocat-scan ${PKG.version}`);
});

test('autocat-scan --help lists the usage and the MCP command', () => {
  const out = run('--help');
  assert.equal(out.status, 0);
  assert.match(out.stdout, /Usage:/);
  assert.match(out.stdout, /autocat-scan <ticker\|mint>/);
  assert.match(out.stdout, /autocat-mcp/);
});

test('autocat-scan with no token exits 1 and explains the usage on stderr', () => {
  const out = run();
  assert.equal(out.status, 1);
  assert.equal(out.stdout, '');
  assert.match(out.stderr, /No token given/);
  assert.match(out.stderr, /autocat-scan BONK/);
});

test('the Scoop/Homebrew package ships both entry points', () => {
  assert.equal(PKG.bin['autocat-scan'], 'bin/autocat-scan.js');
  assert.equal(PKG.bin['autocat-mcp'], 'index.js');
  assert.ok(PKG.files.includes('bin/'), 'bin/ must be published');
  // version and SERVER_INFO are bumped together at release time
  assert.match(PKG.version, /^\d+\.\d+\.\d+$/);
});

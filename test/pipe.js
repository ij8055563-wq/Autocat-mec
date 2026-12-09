// A readable version of the brief's raw pipe test: spawn the server exactly as
// Claude Desktop does, send initialize → tools/list → tools/call, print the
// replies. Usage: node test/pipe.js [TOKEN]

import { handshake, startServer, textOf } from './helpers.js';

const token = process.argv[2] || 'BONK';
// --raw prints the JSON-RPC lines verbatim instead of the rendered text.
const raw = process.argv.includes('--raw');

const server = startServer();

try {
  const init = await handshake(server);
  const list = await server.request('tools/list', {});
  const call = await server.request('tools/call', { name: 'scan_solana_token', arguments: { token } });

  if (raw) {
    for (const message of [init, list, call]) process.stdout.write(`${JSON.stringify(message)}\n`);
  } else {
    console.log(`initialize  ${init.result.serverInfo.name} ${init.result.serverInfo.version} · protocol ${init.result.protocolVersion}`);
    console.log(`tools/list  ${list.result.tools.map((t) => t.name).join(', ')}`);
    console.log(`tools/call  scan_solana_token("${token}")${call.result.isError ? ' [isError]' : ''}`);
    console.log('');
    console.log(textOf(call));
  }
  if (server.stderr.length) console.error(`[server stderr]\n${server.stderr.join('\n')}`);
  process.exitCode = call.result.isError ? 1 : 0;
} catch (error) {
  console.error(`pipe test failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await server.close();
}

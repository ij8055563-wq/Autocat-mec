# autocat-mcp

**A free Solana MCP server for Claude Desktop, Cursor and Windsurf.** Ask your AI about any
Solana token and it reads the chain itself: price, market cap, liquidity, the mint and freeze
authority, the RugCheck risk score — plus the 176 free tools on [autocatsol.com](https://autocatsol.com/ai.html)
and 50 decoded Solana errors with fixes.

Zero dependencies, no API key, no signup, no wallet. Read-only: it cannot sign, send or move
anything.

**For non-developers:** 12 everyday browser tools (no sign-up, nothing uploaded) at [autocatsol.com/easy](https://autocatsol.com/easy/) · a green/yellow/red Solana token check in Telegram at [@autocat_sol_ai_bot](https://t.me/autocat_sol_ai_bot).

[![autocat-mcp MCP server](https://glama.ai/mcp/servers/ij8055563-wq/Autocat-mec/badges/score.svg)](https://glama.ai/mcp/servers/ij8055563-wq/Autocat-mec)
[![release](https://img.shields.io/badge/release-v1.0.1-2ea44f)](https://github.com/ij8055563-wq/Autocat-mec/releases/tag/v1.0.1)
[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/ij8055563-wq/Autocat-mec)
[![node](https://img.shields.io/badge/node-%3E%3D18.17-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![site](https://img.shields.io/badge/autocatsol.com-176%20free%20tools-9945FF)](https://autocatsol.com/ai.html)
[![mcp](https://img.shields.io/badge/MCP-2025--06--18%20%C2%B7%20stdio-8A2BE2)](https://modelcontextprotocol.io)
[![AllMCPs Verified](https://allmcps.com/api/badge/autocat-mcp)](https://allmcps.com/mcp/autocat-mcp?verify=b3fbe866-391f-45ba-855d-d143df059e2f)

```
Bonk  [Jupiter-verified]
mint DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263

PRICE & MARKET
  price             $0.0000019   -1.58% 24h  · +0.37% 1h
  market cap        $167.27M
  liquidity         $660.7K across 30 pairs (meteora, orca, raydium)
  24h volume        $513.9K
  holders           2,129,463

CONTRACT SAFETY
  mint authority    revoked ✓
  freeze authority  revoked ✓
  LP locked         21.1%
  top holder        10.40%
  token program     SPL Token

RISK (RugCheck)
  risk score        7/100  ·  LOW RISK
  ⚠ Mutable metadata — Token metadata can be changed by the owner

LINKS
  full 176-tool report https://autocatsol.com/ai.html
  Bonk scan page       https://autocatsol.com/scan/bonk.html
```

## The three tools

| Tool | What it answers |
| --- | --- |
| `scan_solana_token` | "Is BONK safe?" "What is this CA worth?" "Why did my swap on it fail?" — ticker (`BONK`, `$BONK`) or mint address → price, market cap, FDV, liquidity, 24h volume, holders, mint/freeze authority, LP locked, top holder, Token-2022 transfer fee, RugCheck score and its open risk flags. |
| `get_autocat_tools_info` | "What free Solana tools are there?" "Where can I run a rug check without paying?" "How do I embed a scanner?" — the 176-tool suite (24 Telegram bot commands + 152 browser desks), the ten Live 19 suites by name, the `autocat-scan` CLI, the one-iframe widget and the badge. Filter with `suite` or `query`. |
| `check_solana_error_hint` | "Transaction failed, what now?" — paste the log line or the toast: 50 decoded errors (0x1, slippage 6001 / 0x1771, blockhash not found, Anchor 2000/2002/2006/2019/3002, 3012, rent, too large, compute budget, Token-2022, wallet, RPC 403/429/504, Jito, pump.fun) each with what it means, the fix and the page link. |

Every scan also returns a `structuredContent` object (mint, price, `authorities`, `risk.score`,
`links`) so an agent can reason over the numbers instead of re-parsing the text.

## Install in one line

Scoop (Windows) and Homebrew (macOS, Linux) install two commands from this repository's
[v1.0.1 release](https://github.com/ij8055563-wq/Autocat-mec/releases/tag/v1.0.1) — `autocat-scan`
for a scan in the terminal and `autocat-mcp` for the MCP server. Node is pulled in as a dependency;
there is no npm account, no publish step and nothing to clone.

**Windows — Scoop**

```powershell
scoop bucket add autocat-mec https://github.com/ij8055563-wq/Autocat-mec
scoop install autocat-scan          # bucket/autocat-scan.json
autocat-scan BONK                   # same report as the tool above
```

**macOS / Linux — Homebrew**

```bash
brew tap ij8055563-wq/autocat-mec https://github.com/ij8055563-wq/Autocat-mec
brew install autocat-scan           # Formula/autocat-scan.rb
autocat-scan BONK
```

`autocat-scan --version` prints `autocat-scan 1.0.1`; `autocat-scan <mint> --json` prints the
structured model. Both packages install `autocat-mcp` too, so an MCP client can point at the
command instead of a path:

```json
{ "mcpServers": { "autocat": { "command": "autocat-mcp" } } }
```

Both manifests live in this repository and can be read before you install:
`bucket/autocat-scan.json` (Scoop checks its SHA256), `Formula/autocat-scan.rb` (Homebrew checks
its SHA256), and `scripts/build-release.sh`, which builds the archives those hashes belong to.

## Setup

Node 18.17 or newer — or Deno 2, or Bun. That is the only requirement: the server has no
dependencies to install.

**No checkout, no npm, no path to edit** — with Deno installed, one line runs it from GitHub:

```bash
deno run -A https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/index.js --version
# autocat-mcp 1.0.1 — drop --version to get the MCP server on stdio
```

The same URL in `args` gives any MCP client a server with no install step and no absolute path
(see [Deno or Bun instead of Node](#deno-or-bun-instead-of-node) for the four-host `--allow-net`
flag set that runs it without `-A`).

### Nothing to install at all: a codespace

[Open this repository in GitHub Codespaces](https://codespaces.new/ij8055563-wq/Autocat-mec) and
`.devcontainer/devcontainer.json` does the rest: a Node 22 machine, the offline test suite run once
when the codespace is created, and `autocat-mcp 1.0.1` printed in the terminal when you attach.
From there `node index.js --tools` lists the three tools, and `node bin/autocat-scan.js BONK`
prints a real scan. It is the stock `mcr.microsoft.com/devcontainers/javascript-node:22` image
with nothing else installed, so there is nothing to compile and nothing here for this repository
to pay for — Codespaces charges the compute to your own GitHub account (Free plan: 120 hours and
15 GB-month a month). The server speaks MCP over stdio, so the codespace gives you a terminal to
run it in, not a hosted web page.

### One file, four clients — `.mcp.json`

The repository root holds a `.mcp.json` in the portable `mcpServers` shape. Claude Code reads it as
project scope, current VS Code reads it at the workspace root, and Cursor and Windsurf take the same
one-block copy:

```json
{
  "mcpServers": {
    "autocat": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "github:ij8055563-wq/Autocat-mec"]
    }
  }
}
```

It launches the server straight from GitHub, so there is no absolute path to edit and no npm publish
to wait for. `npx -y github:ij8055563-wq/Autocat-mec` was driven through a full stdio handshake
(`initialize` → `tools/list` → `tools/call`) on 2026-12-10 — the server answered `autocat-mcp 1.0.0`
with its three tools. Point `args` at a local file instead if you prefer a checkout (see the runtime
section below).

| Client | File it reads |
| --- | --- |
| Claude Code | `.mcp.json` at the project root — this file |
| VS Code (Copilot) | `.mcp.json` at the workspace root — this file |
| Cursor | `~/.cursor/mcp.json`, or `.cursor/mcp.json` in the project |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| Claude Desktop | `claude_desktop_config.json` — per-OS path below |

VS Code builds that still use the deprecated Local harness read `.vscode/mcp.json` with a `servers`
key instead of `mcpServers`; the same entry works there as
`{ "servers": { "autocat": { "type": "stdio", "command": "npx", "args": ["-y", "github:ij8055563-wq/Autocat-mec"] } } }`.

### Claude Desktop

Edit `claude_desktop_config.json` and restart the app:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`
- Linux: `~/.config/Claude/claude_desktop_config.json`

**Local checkout** (works today — put your own absolute path in):

```json
{ "mcpServers": { "autocat": { "command": "node", "args": ["/absolute/path/to/autocat-mcp/index.js"] } } }
```

**npx, no checkout** (one line, needs the package on npm or the release tarball):

```json
{ "mcpServers": { "autocat": { "command": "npx", "args": ["-y", "autocat-mcp"] } } }
```

Release-tarball form of the same line, which is how the `autocat-scan` CLI ships:

```json
{ "mcpServers": { "autocat": { "command": "npx", "args": ["-y", "https://github.com/ij8055563-wq/Autocat-mec/releases/download/v1.0.1/autocat-mcp-1.0.1.tgz"] } } }
```

**Straight from this repository** (no npm publish needed, git required):

```json
{ "mcpServers": { "autocat": { "command": "npx", "args": ["-y", "github:ij8055563-wq/Autocat-mec"] } } }
```

> Status: `autocat-mcp` is **not on the npm registry** (`npx autocat-mcp` answers 404), so the
> bare name in the line above will not resolve. The `github:` line and the `v1.0.1` release tarball
> are live and tested, and Scoop/Homebrew install the same code from that release (see
> [Install in one line](#install-in-one-line)); the local checkout line works as soon as you have
> cloned the repository.

### Cursor

`~/.cursor/mcp.json` (global) or `.cursor/mcp.json` in a project — same shape:

```json
{ "mcpServers": { "autocat": { "command": "node", "args": ["/absolute/path/to/autocat-mcp/index.js"] } } }
```

Then enable it under **Settings → MCP**; the three tools show up in Agent mode.

### Windsurf

`~/.codeium/windsurf/mcp_config.json`:

```json
{ "mcpServers": { "autocat": { "command": "node", "args": ["/absolute/path/to/autocat-mcp/index.js"] } } }
```

### Any other MCP client

It speaks MCP over stdio (newline-delimited JSON-RPC 2.0, protocol `2025-06-18`; older versions
are negotiated down automatically). Launch `node index.js` and frame requests on stdin.

```bash
node index.js --version   # autocat-mcp 1.0.1
node index.js --tools     # the tool list as JSON
node index.js --help
AUTOCAT_MCP_DEBUG=1 node index.js   # protocol notes on stderr

node bin/autocat-scan.js BONK       # the same scan as a terminal command
node bin/autocat-scan.js BONK --json
```

### Deno or Bun instead of Node

Written for Node, and it runs unchanged on the other two runtimes: zero dependencies, and nothing
beyond `fetch`, `node:fs` (only when the code itself is on disk) and `process.*` in the server
itself (`node:readline` and `node:child_process` appear only in the tests). Measured 2026-12-10 on
Linux x64 — Node 22.20.0, Deno 2.9.9, Bun 1.4.5: each ran the real handshake
(`initialize` → `tools/list` → `tools/call`) and a live BONK scan.

**Deno** ([deno.land](https://deno.land)) — from a checkout, or straight from GitHub with no clone
and no npm:

```bash
# no checkout, no npm: Deno fetches index.js and lib/*.js over https, and the
# data/*.json catalogues come over fetch instead of node:fs
deno run -A https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/index.js --version
deno run -A https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/index.js   # MCP on stdio

# from a checkout
deno run -A index.js              # MCP server over stdio
deno run -A index.js --version    # autocat-mcp 1.0.1
deno run -A index.js --tools      # the three tool definitions as JSON
```

Client block, no checkout — this exact block answered `initialize` → `tools/list` →
`tools/call(scan_solana_token: "BONK")` with live BONK data on 2026-12-10:

```json
{ "command": "deno", "args": ["run", "--allow-net=raw.githubusercontent.com,api.dexscreener.com,api.rugcheck.xyz,lite-api.jup.ag", "https://raw.githubusercontent.com/ij8055563-wq/Autocat-mec/main/index.js"] }
```

Those four hosts are the whole flag set the URL form needs — three for the live feeds, and
`raw.githubusercontent.com` for the `data/*.json` catalogues. Nothing is read from disk. From a
checkout the same tight flags work with `--allow-read` added (or `--allow-env=AUTOCAT_MCP_DEBUG`
if you want protocol notes on stderr):

```bash
deno run --allow-read --allow-net=api.dexscreener.com,api.rugcheck.xyz,lite-api.jup.ag index.js
```

Tests under Deno: `deno test --allow-all test/` → **19 passed** (16 offline, 3 live), re-run on
2026-12-10 with Deno 2.9.9 against this version.

**Bun** ([bun.sh](https://bun.sh)):

```bash
bun index.js                                  # MCP server over stdio
bun index.js --version                        # autocat-mcp 1.0.1
bun x github:ij8055563-wq/Autocat-mec --version   # no checkout, no npm — autocat-mcp 1.0.1
```

Client blocks: `{ "command": "bun", "args": ["/absolute/path/to/autocat-mcp/index.js"] }` for a
checkout, or `{ "command": "bun", "args": ["x", "github:ij8055563-wq/Autocat-mec"] }` to run it
straight from GitHub. (`bun x github:…` answered `initialize` with `autocat-mcp 1.0.0` and listed the
three tools.)

**Note on older commits**: before 2026-12-10 a URL run stopped at
`TypeError: The URL must be of scheme file` on `data/scan-slugs.json`, because the catalogues were
read with `node:fs` and there is no `https` reader. `lib/load-json.js` now reads them with
`readFileSync` on `file:` and `fetch` on `http(s):`, so pin `main` or any commit after that fix.

## Try it without a client

```bash
# the brief's test: initialize → tools/list → tools/call(scan_solana_token: BONK)
node test/pipe.js BONK

# raw JSON-RPC, exactly what Claude Desktop sends
printf '%s\n' \
'{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"claude-desktop","version":"0.7.0"}}}' \
'{"jsonrpc":"2.0","method":"notifications/initialized"}' \
'{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
'{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"scan_solana_token","arguments":{"token":"BONK"}}}' \
| node index.js
```

Swap `node index.js` for `deno run -A index.js` or `bun index.js` and the same pipe answers — both
were run with it on 2026-12-10.

Ask it in the chat, too:

- *"Scan BONK and tell me if the mint authority is still active."*
- *"What free AutoCat tools cover liquidity depth?"*
- *"Transaction simulation failed: Error processing Instruction 0: custom program error: 0x1771 — what is that?"*

## What it reads

| Feed | Used for | Key |
| --- | --- | --- |
| DexScreener `latest/dex/tokens` | price, market cap, FDV, liquidity, volume, pairs, chart link | none |
| RugCheck `v1/tokens/{mint}/report` | mint/freeze authority, risk score, risk flags, holders, LP locked, transferred fee | none |
| Jupiter `tokens/v2/search` | ticker → mint, verification, holder count | none |

Facts worth knowing before you trust a number:

- **Nothing is cached.** Every call is a fresh read; a scan takes ~1–3s, and RugCheck reports for
  large tokens run to several MB (BONK is ~2.5 MB), so the slow half is RugCheck.
- **A missing reading stays missing.** If a feed is down the field says `n/a` and the reply carries
  a `warning:` line — never a made-up zero and never a "safe" verdict.
- **Ticker collisions are real.** `resolveToken` prefers Jupiter-verified tokens, then the token
  with the most pairs; it lists up to two other tokens using the same ticker and tells you to pass
  the mint address for an exact scan.
- **pump.fun bonding-curve tokens** report no AMM liquidity until they graduate; the scan says so
  instead of showing `$0`.
- **Top-holder % on a pump.fun token** is usually the bonding curve's own account, not a whale.
- This is a research tool, not financial advice, and it never touches a wallet.

## Run it in Docker

The image is what [Glama](https://glama.ai/mcp/servers?query=autocat) builds and health-tests,
and it needs no `npm install`:

```bash
docker build -t autocat-mcp .
docker run -i --rm autocat-mcp        # MCP over stdio
```

## Tests

```bash
npm test                 # 19 tests: 16 offline + 3 live network
node --test test/offline.test.js   # catalogue, error matcher, JSON-RPC handshake (no network)
node --test test/cli.test.js       # the installed autocat-scan command (no network)
node --test test/stdio.test.js     # real scan_solana_token calls against the live feeds
```

The suite drives the real server over stdio — `initialize`, `tools/list`, `tools/call` — and
asserts on live BONK data (resolved mint, positive price, revoked authorities, numeric risk score),
on the error matcher's top hit for ten real log lines, and on a clean protocol handshake
(`-32700` parse error, `-32600` invalid request, `-32601` unknown method, `-32602` unknown tool,
batches, and a notification that must stay silent).

## Files

```
index.js          entry point: stdio server, --help / --version / --tools
bin/autocat-scan.js  the terminal scan Scoop and Homebrew install; .cmd wrappers for Windows
lib/server.js     JSON-RPC 2.0 over stdio (initialize, tools/list, tools/call, ping)
lib/tools.js      the three tool definitions + handlers
lib/scan.js       resolve → fetch → scan model → plain-text report
lib/resolve.js    ticker → mint (Jupiter, then DexScreener)
lib/api.js        the three public feeds, 12s timeout, one retry
lib/errors.js     matcher for 50 decoded Solana errors
lib/tools-info.js the 176-tool catalogue, suites, CLI and widget snippets
data/             errors.json · tools.json · scan-slugs.json (generated from the site)
Dockerfile        node:22-alpine, no install step, CMD node index.js
.mcp.json         portable client config — npx from GitHub, no path to edit
glama.json        Glama registry metadata (maintainers)
bucket/           autocat-scan.json — Scoop manifest (v1.0.1 asset + SHA256)
Formula/          autocat-scan.rb — Homebrew formula (v1.0.1 asset + SHA256)
scripts/          build-release.sh (the zip / tar.gz / tgz for a tag) · verify-release.sh
                  (published asset URLs, and SHA256 against the two manifests)
test/             offline.test.js · cli.test.js · stdio.test.js · pipe.js · helpers.js
```

MIT. Built for [autocatsol.com](https://autocatsol.com/ai.html) — 176 free Solana tools, no signup.

**News and updates** — [Telegram channel @autocat_sol_news](https://t.me/s/autocat_sol_news):
release notes and how-tos, readable in the browser without a Telegram account.

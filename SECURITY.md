# Security Policy

AutoCat Scan (`autocat-mcp`, the `autocat-scan` CLI) is a read-only Solana scanner: it calls
three public, key-less APIs (Jupiter, DexScreener, RugCheck), holds no wallet, no private key
and no user account, and never writes to a chain. A bug that makes it report wrong safety data,
crash on hostile input, or execute something it fetched is still a security issue to us — please
report it privately.

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.0.x (and the `main` branch) | Yes — fixes land here |
| older than 1.0.0 | No |

The package is versioned in `package.json`; the MCP server reports the same version over stdio
(`node index.js --version`).

## Reporting a vulnerability

Please do **not** open a public issue, pull request or discussion for a vulnerability.

1. **GitHub private report** — on
   [github.com/ij8055563-wq/Autocat-mec](https://github.com/ij8055563-wq/Autocat-mec), open the
   **Security** tab → **Advisories** → **Report a vulnerability**. When private vulnerability
   reporting is enabled for this repository the report stays private and visible only to the
   maintainers until an advisory is published.
2. **Email** — `hello@autocatsol.com`. This route always works, and it is the one to use if the
   repository shows no **Report a vulnerability** button. Put `Autocat-mec security` in the
   subject.

## What to include

Enough for us to reproduce the issue:

- affected version or commit, and the runtime (Node, Deno or Bun version)
- the command, tool call or MCP client configuration that triggers it
- what happens, and what you expected instead
- a minimal proof of concept, logs or a transcript — with any real secret, key or wallet
  material removed

## What to expect

- We aim to acknowledge a report within 3 business days and to say whether we can reproduce it.
- We aim to ship a fix, or a written explanation of why the behaviour is intended, before any
  public disclosure, and we will coordinate the disclosure date and advisory text with you.
- Please give us that window before publishing; we will credit you in the advisory unless you
  ask us not to.

## Scope

In scope:

- the MCP server (`index.js`, `lib/`, `bin/`), the bundled data files (`data/`), and the
  install/packaging paths (`Formula/`, `bucket/`, `install.ps1`, `Dockerfile`, `.devcontainer/`)
- the tool definitions and the stdio transport: request handling, argument validation, error
  reporting, resource use on hostile input
- anything that could make a scan result wrong in a way a trader would act on (a token shown as
  safe when its authority is active, a wrong mint for a ticker, a fabricated liquidity or
  holder figure)
- supply chain: a dependency, formula or install script that pulls code you did not intend

Out of scope:

- vulnerabilities in Jupiter, DexScreener, RugCheck or the networks themselves — report those to
  the provider; we will pass on a report if you are unsure where it belongs
- the accuracy of a third-party risk score, or losses from trading a token the scanner rated
- the $AUTOCAT token, its market or its contracts, and the autocatsol.com website — those are
  separate surfaces, and the token is not part of this package
- missing hardening headers, best-practice suggestions, and findings a public scanner reports
  without a concrete impact — open a normal issue for those

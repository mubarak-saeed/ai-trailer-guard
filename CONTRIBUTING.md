# Contributing

Thanks for helping make ai-trailer-guard better.

## Ground rules

- Open an issue before large changes; keep pull requests small and focused.
- Human attribution trailers must never be removed or flagged. A human
  named Claude, Devin or Gemini, or a human email at a company domain,
  is not an AI trailer. Tests enforce this; add a test for every new
  signature or false-positive fix.
- No server, no account, no telemetry. The tool runs locally and in CI only.
- Runtime dependencies stay at zero for the published CLI.

## Development

Requirements: Node 20+ and pnpm 10.

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
```

These are exactly the checks CI runs on Linux, macOS and Windows with
Node 20 and 22. Run them locally before pushing; do not merge on red CI.

## Layout

- `packages/core` — detection, signatures and policy. Shared by CLI and Action.
- `packages/cli` — the published `ai-trailer-guard` package (`atg` command),
  bundled with core so it installs with zero runtime dependencies.
- `packages/action` — the GitHub Action, bundled into
  `packages/action/dist/index.js`, which is committed on purpose.

## Pull requests

Describe what changed and why, link the issue, and list the exact
verification commands and results.

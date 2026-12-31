# Security Policy

## Supported versions

The latest published 1.x release receives security fixes.

## Reporting a vulnerability

Never open a public issue for a vulnerability. Report it privately through
[GitHub Security Advisories](https://github.com/mubarak-saeed/ai-trailer-guard/security/advisories/new)
on this repository, with reproduction steps and impact.

## Security model

- ai-trailer-guard runs locally and in your CI. It has no server, no
  account and no telemetry, and sends no code anywhere.
- The published CLI has zero runtime dependencies.
- The global hook only reads and, in `strip` mode, rewrites the commit
  message file git hands it. It chains hooks you already have and
  `atg uninstall` restores your previous `core.hooksPath`.
- A local hook can always be bypassed with `git commit --no-verify`;
  use the GitHub Action when a policy must hold for a whole team.

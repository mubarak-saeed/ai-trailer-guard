<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
    <img src="assets/logo-light.svg" alt="ai-trailer-guard logo" width="128" height="128">
  </picture>
</p>

<h1 align="center">ai-trailer-guard</h1>

<p align="center">
  Control AI attribution trailers in commits and pull requests: <strong>strip</strong>, <strong>warn</strong>, or <strong>require</strong> disclosure.
</p>

<p align="center">
  <a href="https://github.com/mubarak-saeed/ai-trailer-guard/actions/workflows/ci.yml"><img src="https://github.com/mubarak-saeed/ai-trailer-guard/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
</p>

AI coding tools increasingly stamp your commits with lines like `Co-authored-by: Copilot` — sometimes even when you did not use them. ai-trailer-guard puts you in control of that metadata, locally and in CI, without a server or an account.

## Before / after

Before:

```text
feat: add login

Co-authored-by: Jane Doe <jane@example.com>
Co-authored-by: Copilot <copilot@github.com>
```

After (`strip` mode):

```text
feat: add login

Co-authored-by: Jane Doe <jane@example.com>
```

Human co-authors and `Signed-off-by` are never touched.

## Install

```bash
npx ai-trailer-guard install
```

This installs a global git `commit-msg` hook that protects every repository and chains any hooks you already have. Remove it cleanly with `atg uninstall`, which restores your previous configuration.

Requires Node 20+ and git. The CLI has zero runtime dependencies, no server, no account and no telemetry.

Verify the installation:

```bash
atg status   # installed, with the active mode
atg doctor   # every check ok
```

Then make a test commit with a `Co-authored-by: Copilot` trailer: in the
default `strip` mode the trailer is removed before the commit is saved,
while human co-authors stay.

## Commands

```bash
atg install [--dry-run]     # global hooks, existing hooks chained
atg uninstall [--dry-run]   # restore previous configuration
atg status [--json]
atg config set mode strip   # strip | warn | require
atg check [file|-] [--json] # check a message against policy (stdin with -)
atg clean <file|->          # remove AI trailers from text
atg scan [--json]           # report AI trailers in history (read-only)
atg doctor [--json]         # diagnose installation, hooks and policy
atg completion <shell>      # bash | zsh | fish | powershell
atg help <command>          # examples and options for one command
```

The long command name `ai-trailer-guard` works everywhere `atg` does.
Global options: `-q`/`--quiet`, `--no-color` (`NO_COLOR` is honored too).
Exit codes are stable for scripts: 0 success, 1 policy violation,
2 usage error, 3 system error. Full reference: [docs/cli.md](https://github.com/mubarak-saeed/ai-trailer-guard/blob/main/docs/cli.md).
Something not working? Run `atg doctor`.

## Policy file

Teams can commit `.ai-trailer-guard.yml` (see [examples](https://github.com/mubarak-saeed/ai-trailer-guard/tree/main/examples)):

```yaml
mode: warn
customPatterns:
  - InternalBot
allowPatterns:
  - Jane Doe
```

The CLI and the GitHub Action read the same file.

## GitHub Action

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
- uses: mubarak-saeed/ai-trailer-guard@v1
  with:
    mode: warn
```

The Action verifies every PR commit message plus the PR title and body against your policy.

## Modes

- `strip` — remove AI trailers automatically before the commit is saved.
- `warn` — stop and report; you decide.
- `require` — fail unless AI disclosure is present, for policies that mandate it.

## Detected tools

Copilot, Claude, Cursor, Codex, Windsurf, Gemini, Aider and Devin, in `Co-authored-by`, `Generated with/by`, `Made-with` and `Assisted-by` forms. Custom patterns cover anything else.

Signatures are deliberately precise: a human named Claude, Devin or Gemini, or a human email at a company domain, is never flagged. Use `allowPatterns` for any exception in your team.

## Limits, honestly

- A local hook can be bypassed with `git commit --no-verify`. That is true of every git hook; use the GitHub Action when a policy must hold for a whole team.
- `scan` reports history; it never rewrites it.
- Detection covers known trailer forms. It does not guess who wrote code.

## FAQ

**Will it remove human co-authors?** No. Signatures are precise: a human
named Claude, Devin or Gemini, or a human email at a company domain, is
never flagged. Tests enforce this.

**Does it hide AI use?** It gives you control of attribution metadata.
Teams that mandate disclosure use `require` mode, which fails unless an
AI trailer is present.

**What if I already have git hooks?** They are chained, never
overwritten, and `atg uninstall` restores your previous configuration.

**Does it send my code anywhere?** No. No server, no account, no
telemetry, zero runtime dependencies. It runs locally and in your CI.

## License

MIT

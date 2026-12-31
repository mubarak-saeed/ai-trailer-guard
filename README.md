# ai-trailer-guard

Control AI attribution trailers in commits and pull requests: **strip**, **warn**, or **require** disclosure.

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

## Commands

```bash
atg install                 # global hooks, existing hooks chained
atg uninstall               # restore previous configuration
atg status
atg config set mode strip   # strip | warn | require
atg check [file]            # check a message against policy
atg clean <file>            # remove AI trailers from a text file
atg scan [--json]           # report AI trailers in history (read-only)
```

The long command name `ai-trailer-guard` works everywhere `atg` does.

## Policy file

Teams can commit `.ai-trailer-guard.yml` (see [examples](examples/)):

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

## License

MIT

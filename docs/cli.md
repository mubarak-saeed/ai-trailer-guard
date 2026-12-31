# CLI reference

The command is `atg`; the long name `ai-trailer-guard` works everywhere
`atg` does. Every command has examples first in its own help:

```bash
atg help
atg help check
atg check --help
```

## Commands

| Command | What it does |
| --- | --- |
| `atg install [--dry-run]` | Install the global `commit-msg` hook, chaining existing hooks |
| `atg uninstall [--dry-run]` | Remove the hook and restore your previous `core.hooksPath` |
| `atg status [--json]` | Show installation status and the effective global mode |
| `atg config get mode` | Print the global mode |
| `atg config set mode <strip\|warn\|require>` | Set the global mode |
| `atg check [file\|-] [--json]` | Check a message against policy; stdin when no file or `-` |
| `atg clean <file\|-> [--dry-run]` | Remove AI trailers; `-` reads stdin, writes stdout |
| `atg scan [--json]` | Report AI trailers in history without modifying it |
| `atg doctor [--json]` | Diagnose Node, git, the hook, chaining, mode and policy |
| `atg completion <bash\|zsh\|fish\|powershell>` | Print a shell completion script |

## Global options

- `-h`, `--help` — help for the tool or one command
- `-V`, `--version` — print the version
- `-q`, `--quiet` — suppress informational messages; primary output and
  JSON are still printed, so scripts can rely on the exit code alone
- `--no-color` — disable color. Color is also disabled automatically
  when output is not a terminal, when `NO_COLOR` is set to any
  non-empty value, or when `TERM=dumb`
- `--` — treat everything after it as a positional argument, for file
  names that start with a dash

State-changing commands (`install`, `uninstall`, `clean`) support
`-n`, `--dry-run`: they print exactly what would change and change
nothing.

## Exit codes

Exit codes are stable and documented; scripts may rely on them.

| Code | Meaning |
| --- | --- |
| 0 | Success; policy satisfied |
| 1 | Policy violation, or `doctor` found a failing check |
| 2 | Usage error: unknown command or option, missing argument |
| 3 | System error: unreadable file, invalid policy file, git failure |

Unknown commands suggest the closest match, and every error is one
line on stderr with the next step. Primary output and JSON go to
stdout; informational messages from `clean -` go to stderr so the
cleaned text can be piped safely.

## Shell completion

```bash
# bash
atg completion bash > ~/.local/share/bash-completion/completions/atg
# zsh
atg completion zsh > "${fpath[1]}/_atg"
# fish
atg completion fish > ~/.config/fish/completions/atg.fish
# PowerShell (current session; save the script and source it from $PROFILE to persist)
atg completion powershell | Out-String | Invoke-Expression
```

Completion covers both `atg` and `ai-trailer-guard`, all commands,
options, modes and shell names. Start a new shell after installing it.

## Troubleshooting

Run `atg doctor` first: it checks Node and git availability, whether
the global hook is installed and executable, whether an existing hook
will be chained, the effective mode, and whether the nearest
`.ai-trailer-guard.yml` is valid — each problem with its next step.

export const COMMANDS = [
  "install",
  "uninstall",
  "status",
  "config",
  "check",
  "clean",
  "scan",
  "doctor",
  "completion",
  "help",
] as const;

export type Command = (typeof COMMANDS)[number];

const EXIT_CODES = `Exit codes:
  0  success
  1  policy violation (or doctor found a failing check)
  2  usage error
  3  system error (missing file, invalid policy, git failure)`;

export const ROOT_HELP = `ai-trailer-guard (atg) — control AI attribution trailers

Examples:
  atg install
  atg config set mode strip
  atg check message.txt
  echo "feat: x" | atg check -
  atg doctor

Usage:
  atg <command> [options]

Commands:
  install              Install global git hooks (chains existing hooks)
  uninstall            Remove hooks and restore previous configuration
  status               Show installation status
  config               Get or set the global mode
  check [file|-]       Check a message against policy (default: stdin)
  clean <file|->       Remove AI trailers from text
  scan                 Report AI trailers in repository history
  doctor               Diagnose installation, hooks and policy
  completion <shell>   Print a shell completion script
  help [command]       Show help for a command

Global options:
  -h, --help           Show help
  -V, --version        Print the version
  -q, --quiet          Suppress informational messages
      --no-color       Disable color (NO_COLOR is also honored)

Run 'atg help <command>' for examples and options for one command.

${EXIT_CODES}
`;

const COMMAND_HELP: Record<string, string> = {
  install: `Examples:
  atg install
  atg install --dry-run

Usage:
  atg install [--dry-run] [--quiet] [--no-color]

Installs a global git commit-msg hook that protects every repository.
Existing hooks are chained, never overwritten, and 'atg uninstall'
restores your previous core.hooksPath.

Options:
  -n, --dry-run   Show what would change without changing anything
  -q, --quiet     Suppress the success message
      --no-color  Disable color
`,
  uninstall: `Examples:
  atg uninstall
  atg uninstall --dry-run

Usage:
  atg uninstall [--dry-run] [--quiet] [--no-color]

Removes the ai-trailer-guard hooks and restores your previous
core.hooksPath. Your saved mode is kept for a later reinstall.

Options:
  -n, --dry-run   Show what would change without changing anything
  -q, --quiet     Suppress the success message
      --no-color  Disable color
`,
  status: `Examples:
  atg status
  atg status --json

Usage:
  atg status [--json] [--no-color]

Shows whether the global hook is installed, where it lives and which
mode applies.

Options:
      --json      Print machine-readable JSON to stdout
      --no-color  Disable color
`,
  config: `Examples:
  atg config get mode
  atg config set mode strip
  atg config set mode warn
  atg config set mode require

Usage:
  atg config get mode
  atg config set mode <strip|warn|require> [--quiet]

Modes:
  strip    Remove AI trailers automatically before a commit is saved
  warn     Stop and report; you decide
  require  Fail unless AI disclosure is present

A repository .ai-trailer-guard.yml overrides the global mode.
`,
  check: `Examples:
  atg check message.txt
  atg check - < message.txt
  git log -1 --format=%B | atg check -
  atg check --json message.txt

Usage:
  atg check [file|-] [--json] [--quiet] [--no-color]

Checks a commit message or pull request text against the effective
policy. With no file, or with '-', the text is read from stdin.
In strip mode, check reports as warn because checking never rewrites.

Options:
      --json      Print machine-readable JSON to stdout
  -q, --quiet     Print nothing; use the exit code only
      --no-color  Disable color

Exit codes: 0 satisfied, 1 policy violation, 2 usage, 3 system error.
`,
  clean: `Examples:
  atg clean pr-body.md
  atg clean --dry-run pr-body.md
  cat pr-body.md | atg clean - > cleaned.md

Usage:
  atg clean <file|-> [--dry-run] [--quiet] [--no-color]

Removes AI trailers. A file is rewritten in place; '-' reads stdin and
writes the cleaned text to stdout. Human trailers are never touched.

Options:
  -n, --dry-run   Show what would be removed without writing
  -q, --quiet     Suppress the informational message
      --no-color  Disable color
`,
  scan: `Examples:
  atg scan
  atg scan --json

Usage:
  atg scan [--json] [--quiet] [--no-color]

Reports how many commits in the current repository history carry AI
trailers, grouped by tool. History is never modified.

Options:
      --json      Print machine-readable JSON to stdout
  -q, --quiet     Print nothing in human mode; JSON is still printed
      --no-color  Disable color
`,
  doctor: `Examples:
  atg doctor
  atg doctor --json

Usage:
  atg doctor [--json] [--no-color]

Diagnoses Node and git availability, the global hook installation,
hook chaining, the effective mode and the nearest policy file.
Every problem comes with the next step to fix it.

Options:
      --json      Print machine-readable JSON to stdout
      --no-color  Disable color

Exit codes: 0 healthy or warnings only, 1 a check failed, 3 system error.
`,
  completion: `Examples:
  atg completion bash > ~/.local/share/bash-completion/completions/atg
  atg completion zsh > "\${fpath[1]}/_atg"
  atg completion fish > ~/.config/fish/completions/atg.fish
  atg completion powershell | Out-String | Invoke-Expression

Usage:
  atg completion <bash|zsh|fish|powershell>

Prints a completion script for both 'atg' and 'ai-trailer-guard' to
stdout. Save or source it as shown above; start a new shell afterwards.
`,
  help: `Examples:
  atg help
  atg help check
  atg check --help

Usage:
  atg help [command]

Shows help for the whole tool or for one command.
`,
};

export function commandHelp(command: string): string | null {
  return COMMAND_HELP[command] ?? null;
}

/** Closest command name for a typo, or null when nothing is close. */
export function suggestCommand(input: string): string | null {
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const command of COMMANDS) {
    const distance = editDistance(input.toLowerCase(), command);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = command;
    }
  }
  const threshold = input.length <= 4 ? 1 : 2;
  return bestDistance <= threshold ? best : null;
}

function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return rows[a.length][b.length];
}

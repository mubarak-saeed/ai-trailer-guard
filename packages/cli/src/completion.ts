export const SHELLS = ["bash", "zsh", "fish", "powershell"] as const;
export type Shell = (typeof SHELLS)[number];

const COMMANDS = "install uninstall status config check clean scan doctor completion help";
const FLAGS = "--help --version --quiet --no-color --json --dry-run";

const BASH = `# ai-trailer-guard completion for bash
_atg_complete() {
  local cur prev words cword
  _init_completion 2>/dev/null || {
    cur="\${COMP_WORDS[COMP_CWORD]}"
    prev="\${COMP_WORDS[COMP_CWORD-1]}"
  }
  local commands="${COMMANDS}"
  local flags="${FLAGS} -h -V -q -n"
  case "$prev" in
    config) COMPREPLY=( $(compgen -W "get set" -- "$cur") ); return ;;
    get|set) COMPREPLY=( $(compgen -W "mode" -- "$cur") ); return ;;
    mode) COMPREPLY=( $(compgen -W "strip warn require" -- "$cur") ); return ;;
    completion) COMPREPLY=( $(compgen -W "bash zsh fish powershell" -- "$cur") ); return ;;
    help) COMPREPLY=( $(compgen -W "$commands" -- "$cur") ); return ;;
    check|clean) COMPREPLY=( $(compgen -f -- "$cur") ); return ;;
  esac
  if [[ "$cur" == -* ]]; then
    COMPREPLY=( $(compgen -W "$flags" -- "$cur") )
  elif [[ \${#COMP_WORDS[@]} -le 2 ]]; then
    COMPREPLY=( $(compgen -W "$commands" -- "$cur") )
  else
    COMPREPLY=( $(compgen -W "$flags" -- "$cur") )
  fi
}
complete -F _atg_complete atg
complete -F _atg_complete ai-trailer-guard
`;

const ZSH = `#compdef atg ai-trailer-guard
# ai-trailer-guard completion for zsh
_atg() {
  local -a commands
  commands=(
    'install:Install global git hooks'
    'uninstall:Remove hooks and restore previous configuration'
    'status:Show installation status'
    'config:Get or set the global mode'
    'check:Check a message against policy'
    'clean:Remove AI trailers from text'
    'scan:Report AI trailers in repository history'
    'doctor:Diagnose installation, hooks and policy'
    'completion:Print a shell completion script'
    'help:Show help for a command'
  )
  _arguments -C \\
    '(-h --help)'{-h,--help}'[Show help]' \\
    '(-V --version)'{-V,--version}'[Print the version]' \\
    '(-q --quiet)'{-q,--quiet}'[Suppress informational messages]' \\
    '--no-color[Disable color]' \\
    '--json[Print machine-readable JSON]' \\
    '(-n --dry-run)'{-n,--dry-run}'[Show what would change]' \\
    '1:command:->command' \\
    '*::argument:->argument'
  case $state in
    command) _describe 'command' commands ;;
    argument)
      case $words[1] in
        config) _values 'config' 'get' 'set' ;;
        completion) _values 'shell' bash zsh fish powershell ;;
        help) _describe 'command' commands ;;
        check|clean) _files ;;
      esac
      ;;
  esac
}
_atg "$@"
`;

const FISH = `# ai-trailer-guard completion for fish
complete -c atg -f
complete -c ai-trailer-guard -f
for cmd in atg ai-trailer-guard
  complete -c $cmd -n '__fish_use_subcommand' -a install -d 'Install global git hooks'
  complete -c $cmd -n '__fish_use_subcommand' -a uninstall -d 'Remove hooks and restore previous configuration'
  complete -c $cmd -n '__fish_use_subcommand' -a status -d 'Show installation status'
  complete -c $cmd -n '__fish_use_subcommand' -a config -d 'Get or set the global mode'
  complete -c $cmd -n '__fish_use_subcommand' -a check -d 'Check a message against policy'
  complete -c $cmd -n '__fish_use_subcommand' -a clean -d 'Remove AI trailers from text'
  complete -c $cmd -n '__fish_use_subcommand' -a scan -d 'Report AI trailers in repository history'
  complete -c $cmd -n '__fish_use_subcommand' -a doctor -d 'Diagnose installation, hooks and policy'
  complete -c $cmd -n '__fish_use_subcommand' -a completion -d 'Print a shell completion script'
  complete -c $cmd -n '__fish_use_subcommand' -a help -d 'Show help for a command'
  complete -c $cmd -s h -l help -d 'Show help'
  complete -c $cmd -s V -l version -d 'Print the version'
  complete -c $cmd -s q -l quiet -d 'Suppress informational messages'
  complete -c $cmd -l no-color -d 'Disable color'
  complete -c $cmd -l json -d 'Print machine-readable JSON'
  complete -c $cmd -s n -l dry-run -d 'Show what would change'
  complete -c $cmd -n '__fish_seen_subcommand_from config' -a 'get set'
  complete -c $cmd -n '__fish_seen_subcommand_from completion' -a 'bash zsh fish powershell'
end
`;

const POWERSHELL = `# ai-trailer-guard completion for PowerShell
Register-ArgumentCompleter -CommandName @('atg', 'ai-trailer-guard') -ScriptBlock {
  param($wordToComplete, $commandAst, $cursorPosition)
  $commands = @('install','uninstall','status','config','check','clean','scan','doctor','completion','help')
  $flags = @('--help','--version','--quiet','--no-color','--json','--dry-run','-h','-V','-q','-n')
  $words = $commandAst.CommandElements | ForEach-Object { $_.ToString() }
  $candidates = if ($wordToComplete -like '-*') { $flags }
    elseif ($words -contains 'config') { @('get','set','mode','strip','warn','require') }
    elseif ($words -contains 'completion') { @('bash','zsh','fish','powershell') }
    elseif ($words.Count -le 2) { $commands }
    else { $flags }
  $candidates | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object {
    [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_)
  }
}
`;

export function completionScript(shell: Shell): string {
  switch (shell) {
    case "bash":
      return BASH;
    case "zsh":
      return ZSH;
    case "fish":
      return FISH;
    case "powershell":
      return POWERSHELL;
  }
}

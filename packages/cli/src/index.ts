#!/usr/bin/env node
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyPolicy, type Mode } from "@ai-trailer-guard/core";
import { completionScript, SHELLS, type Shell } from "./completion.js";
import { runDoctor } from "./doctor.js";
import { COMMANDS, ROOT_HELP, commandHelp, suggestCommand } from "./help.js";
import { runCommitMsgHook } from "./hook.js";
import { install, status, statusInfo, uninstall } from "./install.js";
import { CliError, EXIT, green, printInfo, red, yellow, type GlobalOptions } from "./output.js";
import { formatScan, scanHistory } from "./scan.js";
import { loadPolicy, readMode, writeMode } from "./state.js";

export const VERSION = "1.0.0";

interface Parsed {
  positionals: string[];
  flags: Set<string>;
  options: GlobalOptions;
}

const FLAG_ALIASES: Record<string, string> = {
  "-h": "--help",
  "-V": "--version",
  "-v": "--version",
  "-q": "--quiet",
  "-n": "--dry-run",
};

function parseArgs(command: string, args: string[], allowed: string[]): Parsed {
  const positionals: string[] = [];
  const flags = new Set<string>();
  let endOfFlags = false;
  for (const arg of args) {
    if (!endOfFlags && arg === "--") {
      endOfFlags = true;
      continue;
    }
    if (!endOfFlags && arg.startsWith("-") && arg !== "-") {
      const flag = FLAG_ALIASES[arg] ?? arg;
      if (!allowed.includes(flag)) {
        throw new CliError(
          `Unknown option "${arg}" for 'atg ${command}'.`,
          EXIT.usage,
          `Run 'atg help ${command}' to see the supported options.`,
        );
      }
      flags.add(flag);
      continue;
    }
    positionals.push(arg);
  }
  return {
    positionals,
    flags,
    options: { quiet: flags.has("--quiet"), noColor: flags.has("--no-color") },
  };
}

const GLOBAL = ["--quiet", "--no-color"];

function readInput(file: string | undefined): string {
  if (!file || file === "-") return readFileSync(0, "utf8");
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw new CliError(`Cannot read file "${file}".`, EXIT.system, "Check the path and try again.");
  }
}

function usageError(command: string, message: string): CliError {
  return new CliError(message, EXIT.usage, `Run 'atg help ${command}' for examples.`);
}

export function main(argv: string[]): number {
  const [command, ...rest] = argv;

  if (!command || command === "--help" || command === "-h") {
    console.log(ROOT_HELP);
    return EXIT.success;
  }
  if (command === "--version" || command === "-V" || command === "-v" || command === "version") {
    console.log(VERSION);
    return EXIT.success;
  }
  if (command === "help") {
    if (!rest[0]) {
      console.log(ROOT_HELP);
      return EXIT.success;
    }
    const help = commandHelp(rest[0]);
    if (!help) {
      const suggestion = suggestCommand(rest[0]);
      throw new CliError(
        `Unknown command "${rest[0]}".${suggestion ? ` Did you mean "${suggestion}"?` : ""}`,
        EXIT.usage,
        "Run 'atg --help' to list commands.",
      );
    }
    console.log(help);
    return EXIT.success;
  }
  if (command === "hook") {
    if (rest[0] === "commit-msg" && rest[1]) return runCommitMsgHook(rest[1]);
    return EXIT.usage;
  }
  if (!(COMMANDS as readonly string[]).includes(command)) {
    const suggestion = suggestCommand(command);
    throw new CliError(
      `Unknown command "${command}".${suggestion ? ` Did you mean "${suggestion}"?` : ""}`,
      EXIT.usage,
      "Run 'atg --help' to list commands.",
    );
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    console.log(commandHelp(command));
    return EXIT.success;
  }

  switch (command) {
    case "install": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--dry-run"]);
      if (parsed.positionals.length) throw usageError(command, "'atg install' takes no arguments.");
      printInfo(parsed.options, install(parsed.flags.has("--dry-run")));
      return EXIT.success;
    }
    case "uninstall": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--dry-run"]);
      if (parsed.positionals.length) throw usageError(command, "'atg uninstall' takes no arguments.");
      printInfo(parsed.options, uninstall(parsed.flags.has("--dry-run")));
      return EXIT.success;
    }
    case "status": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--json"]);
      if (parsed.positionals.length) throw usageError(command, "'atg status' takes no arguments.");
      if (parsed.flags.has("--json")) {
        console.log(JSON.stringify({ version: VERSION, ...statusInfo() }, null, 2));
      } else if (!parsed.options.quiet) {
        const info = statusInfo();
        const label = info.installed ? green(parsed.options, "installed") : yellow(parsed.options, "not installed");
        console.log(status().replace(info.installed ? "is installed" : "is not installed", `is ${label}`));
      }
      return EXIT.success;
    }
    case "config": {
      const parsed = parseArgs(command, rest, GLOBAL);
      const [action, key, value] = parsed.positionals;
      if (action === "get" && key === "mode" && !value) {
        console.log(readMode());
        return EXIT.success;
      }
      if (action === "set" && key === "mode") {
        if (value !== "strip" && value !== "warn" && value !== "require") {
          throw usageError(command, "Mode must be strip, warn or require.");
        }
        writeMode(value as Mode);
        printInfo(parsed.options, `Mode set to ${value}.`);
        return EXIT.success;
      }
      throw usageError(command, "Usage: atg config get mode | atg config set mode <strip|warn|require>");
    }
    case "check": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--json"]);
      if (parsed.positionals.length > 1) throw usageError(command, "'atg check' takes at most one file.");
      const policy = loadPolicy(process.cwd());
      const effectiveMode = policy.mode === "strip" ? "warn" : policy.mode;
      const result = applyPolicy(readInput(parsed.positionals[0]), { ...policy, mode: effectiveMode });
      if (parsed.flags.has("--json")) {
        console.log(
          JSON.stringify(
            { ok: result.ok, mode: effectiveMode, findings: result.findings, message: result.message },
            null,
            2,
          ),
        );
      } else if (!parsed.options.quiet) {
        console.log(result.ok ? green(parsed.options, result.message) : red(parsed.options, result.message));
      }
      return result.ok ? EXIT.success : EXIT.policy;
    }
    case "clean": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--dry-run"]);
      const [file] = parsed.positionals;
      if (!file || parsed.positionals.length > 1) {
        throw usageError(command, "Usage: atg clean <file|-> [--dry-run]");
      }
      const policy = loadPolicy(process.cwd());
      const result = applyPolicy(readInput(file), { ...policy, mode: "strip" });
      const dryRun = parsed.flags.has("--dry-run");
      if (file === "-") {
        if (dryRun) {
          printInfo(
            parsed.options,
            result.findings.length
              ? `Dry run: would remove ${result.findings.length} AI trailer(s); stdin was not written anywhere.`
              : "Dry run: no AI trailers found.",
          );
        } else {
          process.stdout.write(result.text);
          if (!parsed.options.quiet) console.error(result.message);
        }
        return EXIT.success;
      }
      if (dryRun) {
        const lines = result.findings.map((finding) => `  line ${finding.line}: ${finding.text}`);
        printInfo(
          parsed.options,
          result.findings.length
            ? `Dry run: would remove ${result.findings.length} AI trailer(s) from ${file}:\n${lines.join("\n")}`
            : `Dry run: no AI trailers found in ${file}.`,
        );
        return EXIT.success;
      }
      try {
        writeFileSync(file, result.text);
      } catch {
        throw new CliError(`Cannot write file "${file}".`, EXIT.system, "Check the path and permissions, then try again.");
      }
      printInfo(parsed.options, result.message);
      return EXIT.success;
    }
    case "scan": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--json"]);
      if (parsed.positionals.length) throw usageError(command, "'atg scan' takes no arguments.");
      const report = scanHistory(process.cwd());
      if (parsed.flags.has("--json")) console.log(JSON.stringify(report, null, 2));
      else if (!parsed.options.quiet) console.log(formatScan(report));
      return EXIT.success;
    }
    case "doctor": {
      const parsed = parseArgs(command, rest, [...GLOBAL, "--json"]);
      if (parsed.positionals.length) throw usageError(command, "'atg doctor' takes no arguments.");
      const report = runDoctor(process.cwd());
      if (parsed.flags.has("--json")) {
        console.log(JSON.stringify(report, null, 2));
      } else if (!parsed.options.quiet) {
        for (const check of report.checks) {
          const label =
            check.level === "ok"
              ? green(parsed.options, "ok  ")
              : check.level === "warn"
                ? yellow(parsed.options, "warn")
                : red(parsed.options, "fail");
          console.log(`[${label}] ${check.name}: ${check.detail}`);
          if (check.nextStep) console.log(`       Next: ${check.nextStep}`);
        }
        console.log(report.ok ? "Doctor: no failing checks." : "Doctor: fix the failing checks above.");
      }
      return report.ok ? EXIT.success : EXIT.policy;
    }
    case "completion": {
      const parsed = parseArgs(command, rest, GLOBAL);
      const [shell] = parsed.positionals;
      if (!shell || !(SHELLS as readonly string[]).includes(shell) || parsed.positionals.length > 1) {
        throw usageError(command, "Usage: atg completion <bash|zsh|fish|powershell>");
      }
      process.stdout.write(completionScript(shell as Shell));
      return EXIT.success;
    }
    default:
      console.log(ROOT_HELP);
      return EXIT.success;
  }
}

function isMainModule(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (isMainModule()) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    // End users get one clear line plus the next step, never a stack trace.
    if (error instanceof CliError) {
      console.error(`ai-trailer-guard: ${error.message}${error.nextStep ? ` ${error.nextStep}` : ""}`);
      process.exitCode = error.exitCode;
    } else {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`ai-trailer-guard: ${message.split("\n")[0]}`);
      process.exitCode = EXIT.system;
    }
  }
}

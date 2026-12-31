#!/usr/bin/env node
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyPolicy, type Mode } from "@ai-trailer-guard/core";
import { install, status, uninstall } from "./install.js";
import { runCommitMsgHook } from "./hook.js";
import { formatScan, scanHistory } from "./scan.js";
import { loadPolicy, readMode, writeMode } from "./state.js";

const HELP = `ai-trailer-guard (atg) — control AI attribution trailers

Usage:
  atg install              Install global git hooks (chains existing hooks)
  atg uninstall            Remove hooks and restore previous configuration
  atg status               Show installation status
  atg config get mode      Print the global mode
  atg config set mode <strip|warn|require>
  atg check [file]         Check a message file (or stdin) against policy
  atg clean <file>         Remove AI trailers from a text file in place
  atg scan [--json]        Report AI trailers in repository history
`;

function readInput(file?: string): string {
  return readFileSync(file ?? 0, "utf8");
}

export function main(argv: string[]): number {
  const [command, ...rest] = argv;
  switch (command) {
    case "install":
      console.log(install());
      return 0;
    case "uninstall":
      console.log(uninstall());
      return 0;
    case "status":
      console.log(status());
      return 0;
    case "config": {
      if (rest[0] === "get" && rest[1] === "mode") {
        console.log(readMode());
        return 0;
      }
      if (rest[0] === "set" && rest[1] === "mode") {
        const mode = rest[2] as Mode;
        if (!["strip", "warn", "require"].includes(mode)) {
          console.error("Mode must be strip, warn or require.");
          return 2;
        }
        writeMode(mode);
        console.log(`Mode set to ${mode}.`);
        return 0;
      }
      console.error(HELP);
      return 2;
    }
    case "check": {
      const policy = loadPolicy(process.cwd());
      const result = applyPolicy(readInput(rest[0]), { ...policy, mode: policy.mode === "strip" ? "warn" : policy.mode });
      console.log(result.message);
      return result.ok ? 0 : 1;
    }
    case "clean": {
      if (!rest[0]) {
        console.error("Usage: atg clean <file>");
        return 2;
      }
      const policy = loadPolicy(process.cwd());
      const result = applyPolicy(readFileSync(rest[0], "utf8"), { ...policy, mode: "strip" });
      writeFileSync(rest[0], result.text);
      console.log(result.message);
      return 0;
    }
    case "scan": {
      const report = scanHistory(process.cwd());
      console.log(rest.includes("--json") ? JSON.stringify(report, null, 2) : formatScan(report));
      return 0;
    }
    case "hook":
      if (rest[0] === "commit-msg" && rest[1]) return runCommitMsgHook(rest[1]);
      return 2;
    default:
      console.log(HELP);
      return command ? 2 : 0;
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
  process.exit(main(process.argv.slice(2)));
}

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG_DIR, HOOKS_DIR, readState, writeState } from "./state.js";

function gitConfig(args: string[]): string {
  try {
    return execFileSync("git", ["config", "--global", ...args], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

export function install(): string {
  const cliEntry = fileURLToPath(new URL("./index.js", import.meta.url));
  const previous = gitConfig(["--get", "core.hooksPath"]) || null;
  mkdirSync(HOOKS_DIR, { recursive: true });
  const hook = [
    "#!/bin/sh",
    "# ai-trailer-guard commit-msg hook",
    `exec node "${cliEntry}" hook commit-msg "$1"`,
    "",
  ].join("\n");
  const hookPath = join(HOOKS_DIR, "commit-msg");
  writeFileSync(hookPath, hook);
  chmodSync(hookPath, 0o755);
  if (previous !== HOOKS_DIR) {
    writeState({ previousHooksPath: previous, cliEntry });
  }
  gitConfig(["core.hooksPath", HOOKS_DIR]);
  return `Installed global commit-msg hook in ${HOOKS_DIR}. Existing hooks are chained.`;
}

export function uninstall(): string {
  const state = readState();
  const current = gitConfig(["--get", "core.hooksPath"]);
  if (current === HOOKS_DIR) {
    if (state?.previousHooksPath) gitConfig(["core.hooksPath", state.previousHooksPath]);
    else gitConfig(["--unset", "core.hooksPath"]);
  }
  if (existsSync(CONFIG_DIR)) rmSync(CONFIG_DIR, { recursive: true, force: true });
  return "Uninstalled. Previous git hooks configuration restored.";
}

export function status(): string {
  const current = gitConfig(["--get", "core.hooksPath"]);
  const installed = current === HOOKS_DIR && existsSync(join(HOOKS_DIR, "commit-msg"));
  return installed
    ? `ai-trailer-guard is installed (hooks: ${HOOKS_DIR}).`
    : "ai-trailer-guard is not installed. Run: atg install";
}

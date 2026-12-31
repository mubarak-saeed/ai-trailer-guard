import { execFileSync } from "node:child_process";
import { accessSync, chmodSync, constants, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { HOOKS_DIR, STATE_FILE, readMode, readState, writeState } from "./state.js";

export function gitConfig(args: string[]): string {
  try {
    return execFileSync("git", ["config", "--global", ...args], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

export function gitVersion(): string | null {
  try {
    return execFileSync("git", ["--version"], { encoding: "utf8" }).trim();
  } catch {
    return null;
  }
}

function shellPath(path: string): string {
  return path.replace(/\\/g, "/").replace(/"/g, '\\"');
}

export interface StatusInfo {
  installed: boolean;
  hooksDir: string;
  hooksPath: string | null;
  hookFile: string;
  hookExists: boolean;
  mode: string;
}

export function statusInfo(): StatusInfo {
  const current = gitConfig(["--get", "core.hooksPath"]) || null;
  const hookFile = join(HOOKS_DIR, "commit-msg");
  const hookExists = existsSync(hookFile);
  return {
    installed: current === HOOKS_DIR && hookExists,
    hooksDir: HOOKS_DIR,
    hooksPath: current,
    hookFile,
    hookExists,
    mode: readMode(),
  };
}

export function install(dryRun = false): string {
  const cliEntry = fileURLToPath(new URL("./index.js", import.meta.url));
  const rawPrevious = gitConfig(["--get", "core.hooksPath"]) || null;
  const previous =
    rawPrevious && rawPrevious !== HOOKS_DIR
      ? isAbsolute(rawPrevious)
        ? rawPrevious
        : resolve(rawPrevious)
      : rawPrevious;
  if (dryRun) {
    return [
      "Dry run: nothing was changed.",
      `Would write hook: ${join(HOOKS_DIR, "commit-msg")}`,
      `Would set core.hooksPath to ${HOOKS_DIR}.`,
      previous && previous !== HOOKS_DIR
        ? `Existing hooks in ${previous} would be chained.`
        : "No existing global hooks path to chain.",
    ].join("\n");
  }
  mkdirSync(HOOKS_DIR, { recursive: true });
  const hook = [
    "#!/bin/sh",
    "# ai-trailer-guard commit-msg hook",
    `exec "${shellPath(process.execPath)}" "${shellPath(cliEntry)}" hook commit-msg "$1"`,
    "",
  ].join("\n");
  const hookPath = join(HOOKS_DIR, "commit-msg");
  writeFileSync(hookPath, hook);
  chmodSync(hookPath, 0o755);
  if (previous !== HOOKS_DIR) writeState({ previousHooksPath: previous, cliEntry });
  gitConfig(["core.hooksPath", HOOKS_DIR]);
  return `Installed global commit-msg hook in ${HOOKS_DIR}. Existing hooks are chained.`;
}

export function uninstall(dryRun = false): string {
  const state = readState();
  const current = gitConfig(["--get", "core.hooksPath"]);
  if (dryRun) {
    return [
      "Dry run: nothing was changed.",
      current === HOOKS_DIR
        ? state?.previousHooksPath
          ? `Would restore core.hooksPath to ${state.previousHooksPath}.`
          : "Would unset core.hooksPath."
        : "core.hooksPath does not point to ai-trailer-guard; it would be left alone.",
      `Would remove ${HOOKS_DIR} and the install state. Your saved mode would be kept.`,
    ].join("\n");
  }
  if (current === HOOKS_DIR) {
    if (state?.previousHooksPath) gitConfig(["core.hooksPath", state.previousHooksPath]);
    else gitConfig(["--unset", "core.hooksPath"]);
  }
  if (existsSync(HOOKS_DIR)) rmSync(HOOKS_DIR, { recursive: true, force: true });
  if (existsSync(STATE_FILE)) rmSync(STATE_FILE, { force: true });
  return "Uninstalled. Previous git hooks configuration restored.";
}

export function status(): string {
  const info = statusInfo();
  return info.installed
    ? `ai-trailer-guard is installed (hooks: ${HOOKS_DIR}, mode: ${info.mode}).`
    : "ai-trailer-guard is not installed. Run: atg install";
}

export function hookFileHealth(): { exists: boolean; executable: boolean; pointsToCli: boolean } {
  const hookFile = join(HOOKS_DIR, "commit-msg");
  if (!existsSync(hookFile)) return { exists: false, executable: false, pointsToCli: false };
  let executable = true;
  try {
    accessSync(hookFile, constants.X_OK);
  } catch {
    executable = process.platform === "win32";
  }
  let pointsToCli = false;
  try {
    pointsToCli = readFileSync(hookFile, "utf8").includes("ai-trailer-guard");
  } catch {
    pointsToCli = false;
  }
  return { exists: true, executable, pointsToCli };
}

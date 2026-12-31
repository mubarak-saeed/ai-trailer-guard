import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DEFAULT_POLICY, parsePolicy, type Mode, type Policy } from "@ai-trailer-guard/core";

export const CONFIG_DIR = join(homedir(), ".config", "ai-trailer-guard");
export const HOOKS_DIR = join(CONFIG_DIR, "hooks");
export const STATE_FILE = join(CONFIG_DIR, "state.json");
export const CONFIG_FILE = join(CONFIG_DIR, "config.json");
export const POLICY_FILE = ".ai-trailer-guard.yml";

export interface State {
  previousHooksPath: string | null;
  cliEntry: string;
}

export function readState(): State | null {
  if (!existsSync(STATE_FILE)) return null;
  try {
    return JSON.parse(readFileSync(STATE_FILE, "utf8")) as State;
  } catch {
    return null;
  }
}

export function writeState(state: State): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
}

export function readMode(): Mode {
  if (!existsSync(CONFIG_FILE)) return DEFAULT_POLICY.mode;
  try {
    const parsed = JSON.parse(readFileSync(CONFIG_FILE, "utf8")) as { mode?: Mode };
    return parsed.mode === "strip" || parsed.mode === "warn" || parsed.mode === "require"
      ? parsed.mode
      : DEFAULT_POLICY.mode;
  } catch {
    return DEFAULT_POLICY.mode;
  }
}

export function writeMode(mode: Mode): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_FILE, JSON.stringify({ mode }, null, 2) + "\n");
}

/** Find the nearest policy file walking up from cwd, like other dev tools. */
export function findPolicyFile(cwd: string): string | null {
  let dir = resolve(cwd);
  for (;;) {
    const file = join(dir, POLICY_FILE);
    if (existsSync(file)) return file;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** Nearest repo policy file wins; otherwise the global mode applies. */
export function loadPolicy(cwd: string): Policy {
  const file = findPolicyFile(cwd);
  if (file) {
    try {
      return parsePolicy(readFileSync(file, "utf8"));
    } catch (error) {
      throw new Error(`Invalid policy file ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return { ...DEFAULT_POLICY, mode: readMode() };
}

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DEFAULT_POLICY, parsePolicy, type Mode, type Policy } from "@ai-trailer-guard/core";

export const CONFIG_DIR = join(homedir(), ".config", "ai-trailer-guard");
export const HOOKS_DIR = join(CONFIG_DIR, "hooks");
const STATE_FILE = join(CONFIG_DIR, "state.json");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");

export interface State {
  previousHooksPath: string | null;
  cliEntry: string;
}

export function readState(): State | null {
  if (!existsSync(STATE_FILE)) return null;
  return JSON.parse(readFileSync(STATE_FILE, "utf8")) as State;
}

export function writeState(state: State): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
}

export function readMode(): Mode {
  if (!existsSync(CONFIG_FILE)) return DEFAULT_POLICY.mode;
  const parsed = JSON.parse(readFileSync(CONFIG_FILE, "utf8")) as { mode?: Mode };
  return parsed.mode ?? DEFAULT_POLICY.mode;
}

export function writeMode(mode: Mode): void {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_FILE, JSON.stringify({ mode }, null, 2) + "\n");
}

/** Repo policy file wins; otherwise the global mode applies. */
export function loadPolicy(cwd: string): Policy {
  const file = join(cwd, ".ai-trailer-guard.yml");
  if (existsSync(file)) return parsePolicy(readFileSync(file, "utf8"));
  return { ...DEFAULT_POLICY, mode: readMode() };
}

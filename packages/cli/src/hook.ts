import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyPolicy } from "@ai-trailer-guard/core";
import { HOOKS_DIR, loadPolicy, readState } from "./state.js";

/** Run a chained commit-msg hook if one exists; returns its exit code. */
function runChained(messageFile: string): number {
  const candidates: string[] = [];
  const state = readState();
  if (state?.previousHooksPath) candidates.push(join(state.previousHooksPath, "commit-msg"));
  try {
    // --git-common-dir resolves the main repository's .git even from a
    // linked worktree, where the conventional hooks live.
    const gitDir = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
      encoding: "utf8",
    }).trim();
    candidates.push(join(gitDir, "hooks", "commit-msg"));
  } catch {
    // not inside a repository; nothing to chain
  }
  for (const candidate of candidates) {
    if (candidate.startsWith(HOOKS_DIR)) continue;
    if (existsSync(candidate)) {
      const result = spawnSync(candidate, [messageFile], { stdio: "inherit" });
      if (result.status !== 0) return result.status ?? 1;
    }
  }
  return 0;
}

export function runCommitMsgHook(messageFile: string): number {
  const chained = runChained(messageFile);
  if (chained !== 0) return chained;
  const policy = loadPolicy(process.cwd());
  const original = readFileSync(messageFile, "utf8");
  const result = applyPolicy(original, policy);
  if (policy.mode === "strip" && result.text !== original) {
    writeFileSync(messageFile, result.text);
  }
  if (!result.ok) {
    console.error(`ai-trailer-guard: ${result.message}`);
    return 1;
  }
  return 0;
}

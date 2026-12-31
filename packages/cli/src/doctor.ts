import { existsSync } from "node:fs";
import { join } from "node:path";
import { gitVersion, hookFileHealth, statusInfo } from "./install.js";
import { findPolicyFile, loadPolicy, readMode, readState } from "./state.js";

export type CheckLevel = "ok" | "warn" | "fail";

export interface DoctorCheck {
  name: string;
  level: CheckLevel;
  detail: string;
  nextStep?: string;
}

export interface DoctorReport {
  ok: boolean;
  checks: DoctorCheck[];
}

export function runDoctor(cwd: string): DoctorReport {
  const checks: DoctorCheck[] = [];

  const nodeMajor = Number(process.versions.node.split(".")[0]);
  checks.push(
    nodeMajor >= 20
      ? { name: "node", level: "ok", detail: `Node ${process.versions.node}` }
      : {
          name: "node",
          level: "fail",
          detail: `Node ${process.versions.node} is too old; ai-trailer-guard needs Node 20+`,
          nextStep: "Upgrade Node to 20 or newer.",
        },
  );

  const git = gitVersion();
  checks.push(
    git
      ? { name: "git", level: "ok", detail: git }
      : { name: "git", level: "fail", detail: "git was not found on PATH", nextStep: "Install git and reopen your terminal." },
  );

  const info = statusInfo();
  const health = hookFileHealth();
  if (info.installed && health.executable && health.pointsToCli) {
    checks.push({ name: "hook", level: "ok", detail: `Global commit-msg hook installed in ${info.hooksDir}` });
  } else if (!info.hookExists && info.hooksPath !== info.hooksDir) {
    checks.push({
      name: "hook",
      level: "warn",
      detail: "Global hook is not installed",
      nextStep: "Run: atg install",
    });
  } else {
    checks.push({
      name: "hook",
      level: "fail",
      detail: !health.exists
        ? "core.hooksPath points to ai-trailer-guard but the hook file is missing"
        : !health.pointsToCli
          ? "The hook file does not look like an ai-trailer-guard hook"
          : "The hook file is not executable",
      nextStep: "Run: atg install",
    });
  }

  const state = readState();
  if (state?.previousHooksPath) {
    const chained = join(state.previousHooksPath, "commit-msg");
    checks.push(
      existsSync(chained)
        ? { name: "chaining", level: "ok", detail: `Existing hook will be chained: ${chained}` }
        : {
            name: "chaining",
            level: "warn",
            detail: `Previous hooks path has no commit-msg hook: ${state.previousHooksPath}`,
            nextStep: "Nothing to do unless you expected a hook there.",
          },
    );
  }

  checks.push({ name: "mode", level: "ok", detail: `Global mode: ${readMode()}` });

  const policyFile = findPolicyFile(cwd);
  if (!policyFile) {
    checks.push({
      name: "policy",
      level: "ok",
      detail: "No .ai-trailer-guard.yml found; the global mode applies",
    });
  } else {
    try {
      const policy = loadPolicy(cwd);
      checks.push({ name: "policy", level: "ok", detail: `${policyFile} (mode: ${policy.mode})` });
    } catch (error) {
      checks.push({
        name: "policy",
        level: "fail",
        detail: error instanceof Error ? error.message : String(error),
        nextStep: `Fix ${policyFile}, then run: atg doctor`,
      });
    }
  }

  return { ok: checks.every((check) => check.level !== "fail"), checks };
}

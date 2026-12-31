import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applyPolicy, parsePolicy, DEFAULT_POLICY, type Policy } from "@ai-trailer-guard/core";

interface PullRequestEvent {
  pull_request?: {
    title?: string;
    body?: string | null;
    base?: { sha?: string };
    head?: { sha?: string };
  };
}

function loadPolicy(): Policy {
  const file = process.env.INPUT_POLICY_FILE || ".ai-trailer-guard.yml";
  let policy: Policy = { ...DEFAULT_POLICY, mode: "warn" };
  if (existsSync(file)) policy = parsePolicy(readFileSync(file, "utf8"));
  const mode = process.env.INPUT_MODE;
  if (mode) {
    if (mode !== "strip" && mode !== "warn" && mode !== "require") {
      throw new Error(`Invalid mode "${mode}"; expected strip, warn or require.`);
    }
    policy.mode = mode;
  }
  // An Action cannot rewrite commits; strip is verified as warn.
  if (policy.mode === "strip") policy.mode = "warn";
  return policy;
}

function commitMessages(base: string, head: string): string[] {
  const raw = execFileSync("git", ["log", "--format=%B%x1e", `${base}..${head}`], { encoding: "utf8" });
  return raw.split("\x1e").map((m) => m.trim()).filter(Boolean);
}

export function run(): number {
  const policy = loadPolicy();
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const event: PullRequestEvent = eventPath && existsSync(eventPath)
    ? (JSON.parse(readFileSync(eventPath, "utf8")) as PullRequestEvent)
    : {};
  const pr = event.pull_request;
  const problems: string[] = [];

  const texts: Array<[string, string]> = [];
  if (pr?.title) texts.push(["PR title", pr.title]);
  if (pr?.body) texts.push(["PR body", pr.body]);
  if (pr?.base?.sha && pr?.head?.sha) {
    commitMessages(pr.base.sha, pr.head.sha).forEach((message, i) => {
      texts.push([`commit ${i + 1}`, message]);
    });
  }

  for (const [label, text] of texts) {
    const result = applyPolicy(text, policy);
    if (!result.ok) problems.push(`${label}: ${result.message}`);
  }

  if (problems.length) {
    console.error(`ai-trailer-guard policy violations:\n${problems.join("\n")}`);
    return 1;
  }
  console.log("ai-trailer-guard: attribution policy satisfied.");
  return 0;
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
    process.exit(run());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`ai-trailer-guard: ${message.split("\n")[0]}`);
    process.exit(1);
  }
}

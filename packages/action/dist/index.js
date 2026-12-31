// src/index.ts
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// ../core/dist/signatures.js
var KNOWN_TOOLS = [
  { tool: "copilot", fragments: ["copilot", "copilot@github.com"] },
  { tool: "claude", fragments: ["claude", "anthropic.com"] },
  { tool: "cursor", fragments: ["cursor", "cursor.com", "cursoragent"] },
  { tool: "codex", fragments: ["codex", "openai.com"] },
  { tool: "windsurf", fragments: ["windsurf", "codeium"] },
  { tool: "gemini", fragments: ["gemini", "google.com"] },
  { tool: "aider", fragments: ["aider"] },
  { tool: "devin", fragments: ["devin", "cognition"] }
];
var CO_AUTHOR = /^\s*co-authored-by\s*:/i;
var GENERATED = /^\s*(?:🤖\s*)?generated\s+(?:with|by)\b/i;
var MADE_WITH = /^\s*made-with\s*:/i;
var ASSISTED_BY = /^\s*assisted-by\s*:/i;
function trailerForm(line) {
  if (CO_AUTHOR.test(line))
    return "co-authored-by";
  if (GENERATED.test(line))
    return "generated";
  if (MADE_WITH.test(line))
    return "made-with";
  if (ASSISTED_BY.test(line))
    return "generated";
  return null;
}
function matchTool(line, tools = KNOWN_TOOLS) {
  const lower = line.toLowerCase();
  for (const sig of tools) {
    if (sig.fragments.some((f) => lower.includes(f)))
      return sig.tool;
  }
  return null;
}

// ../core/dist/detect.js
function detect(text, options = {}) {
  const tools = options.tools ?? KNOWN_TOOLS;
  const custom = (options.customPatterns ?? []).map((p) => new RegExp(p, "i"));
  const allow = (options.allowPatterns ?? []).map((p) => new RegExp(p, "i"));
  const findings = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (allow.some((re) => re.test(line)))
      return;
    const form = trailerForm(line);
    if (form) {
      const tool = matchTool(line, tools);
      if (tool)
        findings.push({ line: index + 1, text: line, tool, form });
      return;
    }
    if (custom.some((re) => re.test(line))) {
      findings.push({ line: index + 1, text: line, tool: "custom", form: "custom" });
    }
  });
  return findings;
}
function strip(text, options = {}) {
  const removed = detect(text, options);
  if (removed.length === 0)
    return { text, removed };
  const drop = new Set(removed.map((f) => f.line));
  const kept = text.split(/\r?\n/).filter((_, i) => !drop.has(i + 1));
  let result = kept.join("\n");
  result = result.replace(/\n{3,}/g, "\n\n");
  if (text.endsWith("\n") && !result.endsWith("\n"))
    result += "\n";
  return { text: result, removed };
}

// ../core/dist/policy.js
var DEFAULT_POLICY = { mode: "strip", customPatterns: [], allowPatterns: [] };
function applyPolicy(text, policy) {
  const options = {
    customPatterns: policy.customPatterns,
    allowPatterns: policy.allowPatterns
  };
  const findings = detect(text, options);
  if (policy.mode === "strip") {
    const { text: cleaned, removed } = strip(text, options);
    return {
      ok: true,
      text: cleaned,
      findings: removed,
      message: removed.length ? `Removed ${removed.length} AI trailer(s).` : "No AI trailers found."
    };
  }
  if (policy.mode === "warn") {
    return {
      ok: findings.length === 0,
      text,
      findings,
      message: findings.length ? `AI trailer(s) found:
${findings.map((f) => `  line ${f.line}: ${f.text}`).join("\n")}` : "No AI trailers found."
    };
  }
  return {
    ok: findings.length > 0,
    text,
    findings,
    message: findings.length ? "AI disclosure present." : "Policy requires AI disclosure, but no AI trailer was found."
  };
}
function parsePolicy(source) {
  const policy = { ...DEFAULT_POLICY, customPatterns: [], allowPatterns: [] };
  let listKey = null;
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, "");
    if (!line.trim())
      continue;
    const item = line.match(/^\s+-\s+(.+)$/);
    if (item && listKey) {
      policy[listKey].push(unquote(item[1].trim()));
      continue;
    }
    const kv = line.match(/^([A-Za-z]+)\s*:\s*(.*)$/);
    if (!kv)
      throw new Error(`Invalid policy line: ${raw}`);
    const [, key, value] = kv;
    listKey = null;
    if (key === "mode") {
      const mode = unquote(value.trim());
      if (mode !== "strip" && mode !== "warn" && mode !== "require") {
        throw new Error(`Invalid mode "${mode}"; expected strip, warn or require.`);
      }
      policy.mode = mode;
    } else if (key === "customPatterns" || key === "allowPatterns") {
      if (value.trim())
        throw new Error(`${key} must be a list.`);
      listKey = key;
    } else {
      throw new Error(`Unknown policy key "${key}".`);
    }
  }
  for (const p of [...policy.customPatterns, ...policy.allowPatterns])
    new RegExp(p);
  return policy;
}
function unquote(value) {
  if (value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1);
  }
  return value;
}

// src/index.ts
function loadPolicy() {
  const file = process.env.INPUT_POLICY_FILE || ".ai-trailer-guard.yml";
  let policy = { ...DEFAULT_POLICY, mode: "warn" };
  if (existsSync(file)) policy = parsePolicy(readFileSync(file, "utf8"));
  const mode = process.env.INPUT_MODE;
  if (mode === "strip" || mode === "warn" || mode === "require") policy.mode = mode;
  if (policy.mode === "strip") policy.mode = "warn";
  return policy;
}
function commitMessages(base, head) {
  const raw = execFileSync("git", ["log", "--format=%B%x1e", `${base}..${head}`], { encoding: "utf8" });
  return raw.split("").map((m) => m.trim()).filter(Boolean);
}
function run() {
  const policy = loadPolicy();
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const event = eventPath && existsSync(eventPath) ? JSON.parse(readFileSync(eventPath, "utf8")) : {};
  const pr = event.pull_request;
  const problems = [];
  const texts = [];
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
    console.error(`ai-trailer-guard policy violations:
${problems.join("\n")}`);
    return 1;
  }
  console.log("ai-trailer-guard: attribution policy satisfied.");
  return 0;
}
function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}
if (isMainModule()) {
  process.exit(run());
}
export {
  run
};

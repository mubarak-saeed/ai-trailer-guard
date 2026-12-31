import { detect, strip, type DetectOptions, type Finding } from "./detect.js";

export type Mode = "strip" | "warn" | "require";

export interface Policy {
  mode: Mode;
  customPatterns: string[];
  allowPatterns: string[];
}

export const DEFAULT_POLICY: Policy = { mode: "strip", customPatterns: [], allowPatterns: [] };

export interface PolicyResult {
  ok: boolean;
  text: string;
  findings: Finding[];
  message: string;
}

export function applyPolicy(text: string, policy: Policy): PolicyResult {
  const options: DetectOptions = {
    customPatterns: policy.customPatterns,
    allowPatterns: policy.allowPatterns,
  };
  const findings = detect(text, options);
  if (policy.mode === "strip") {
    const { text: cleaned, removed } = strip(text, options);
    return {
      ok: true,
      text: cleaned,
      findings: removed,
      message: removed.length ? `Removed ${removed.length} AI trailer(s).` : "No AI trailers found.",
    };
  }
  if (policy.mode === "warn") {
    return {
      ok: findings.length === 0,
      text,
      findings,
      message: findings.length
        ? `AI trailer(s) found:\n${findings.map((f) => `  line ${f.line}: ${f.text}`).join("\n")}`
        : "No AI trailers found.",
    };
  }
  // require: disclosure must be present
  return {
    ok: findings.length > 0,
    text,
    findings,
    message: findings.length
      ? "AI disclosure present."
      : "Policy requires AI disclosure, but no AI trailer was found.",
  };
}

/**
 * Parse the small YAML subset used by .ai-trailer-guard.yml:
 *   mode: strip|warn|require
 *   customPatterns:
 *     - regex
 *   allowPatterns:
 *     - regex
 */
export function parsePolicy(source: string): Policy {
  const policy: Policy = { ...DEFAULT_POLICY, customPatterns: [], allowPatterns: [] };
  let listKey: "customPatterns" | "allowPatterns" | null = null;
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, "");
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.+)$/);
    if (item && listKey) {
      policy[listKey].push(unquote(item[1].trim()));
      continue;
    }
    const kv = line.match(/^([A-Za-z]+)\s*:\s*(.*)$/);
    if (!kv) throw new Error(`Invalid policy line: ${raw}`);
    const [, key, value] = kv;
    listKey = null;
    if (key === "mode") {
      const mode = unquote(value.trim());
      if (mode !== "strip" && mode !== "warn" && mode !== "require") {
        throw new Error(`Invalid mode "${mode}"; expected strip, warn or require.`);
      }
      policy.mode = mode;
    } else if (key === "customPatterns" || key === "allowPatterns") {
      if (value.trim()) throw new Error(`${key} must be a list.`);
      listKey = key;
    } else {
      throw new Error(`Unknown policy key "${key}".`);
    }
  }
  for (const p of [...policy.customPatterns, ...policy.allowPatterns]) new RegExp(p);
  return policy;
}

function unquote(value: string): string {
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

import { KNOWN_TOOLS, matchTool, trailerForm, type ToolSignature, type TrailerForm } from "./signatures.js";

export interface Finding {
  line: number;
  text: string;
  tool: string;
  form: TrailerForm;
}

export interface DetectOptions {
  tools?: ToolSignature[];
  /** Extra regex sources; matching lines are treated as AI trailers. */
  customPatterns?: string[];
  /** Regex sources; matching lines are never flagged. */
  allowPatterns?: string[];
}

export function detect(text: string, options: DetectOptions = {}): Finding[] {
  const tools = options.tools ?? KNOWN_TOOLS;
  const custom = (options.customPatterns ?? []).map((p) => new RegExp(p, "i"));
  const allow = (options.allowPatterns ?? []).map((p) => new RegExp(p, "i"));
  const findings: Finding[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (allow.some((re) => re.test(line))) return;
    const form = trailerForm(line);
    if (form) {
      const tool = matchTool(line, tools);
      if (tool) {
        findings.push({ line: index + 1, text: line, tool, form });
        return;
      }
      // A trailer from an unknown tool can still match a custom pattern,
      // e.g. "Co-authored-by: InternalBot" with customPatterns: [InternalBot].
    }
    if (custom.some((re) => re.test(line))) {
      findings.push({ line: index + 1, text: line, tool: "custom", form: form ?? "custom" });
    }
  });
  return findings;
}

export function strip(text: string, options: DetectOptions = {}): { text: string; removed: Finding[] } {
  const removed = detect(text, options);
  if (removed.length === 0) return { text, removed };
  const drop = new Set(removed.map((f) => f.line));
  const kept = text.split(/\r?\n/).filter((_, i) => !drop.has(i + 1));
  let result = kept.join("\n");
  result = result.replace(/\n{3,}/g, "\n\n");
  if (text.endsWith("\n") && !result.endsWith("\n")) result += "\n";
  return { text: result, removed };
}

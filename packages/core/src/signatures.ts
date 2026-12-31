export interface ToolSignature {
  tool: string;
  /** Lowercase fragments that identify the tool in a trailer line. */
  fragments: string[];
}

export const KNOWN_TOOLS: ToolSignature[] = [
  { tool: "copilot", fragments: ["copilot", "copilot@github.com"] },
  { tool: "claude", fragments: ["claude", "anthropic.com"] },
  { tool: "cursor", fragments: ["cursor", "cursor.com", "cursoragent"] },
  { tool: "codex", fragments: ["codex", "openai.com"] },
  { tool: "windsurf", fragments: ["windsurf", "codeium"] },
  { tool: "gemini", fragments: ["gemini", "google.com"] },
  { tool: "aider", fragments: ["aider"] },
  { tool: "devin", fragments: ["devin", "cognition"] },
];

export type TrailerForm = "co-authored-by" | "generated" | "made-with" | "custom";

const CO_AUTHOR = /^\s*co-authored-by\s*:/i;
const GENERATED = /^\s*(?:🤖\s*)?generated\s+(?:with|by)\b/i;
const MADE_WITH = /^\s*made-with\s*:/i;
const ASSISTED_BY = /^\s*assisted-by\s*:/i;

export function trailerForm(line: string): TrailerForm | null {
  if (CO_AUTHOR.test(line)) return "co-authored-by";
  if (GENERATED.test(line)) return "generated";
  if (MADE_WITH.test(line)) return "made-with";
  if (ASSISTED_BY.test(line)) return "generated";
  return null;
}

export function matchTool(line: string, tools: ToolSignature[] = KNOWN_TOOLS): string | null {
  const lower = line.toLowerCase();
  for (const sig of tools) {
    if (sig.fragments.some((f) => lower.includes(f))) return sig.tool;
  }
  return null;
}

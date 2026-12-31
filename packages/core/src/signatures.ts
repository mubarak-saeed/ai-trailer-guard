export interface ToolSignature {
  tool: string;
  /**
   * Precise patterns that identify the tool in a trailer line.
   * Deliberately narrow: a human named Claude, Devin or Gemini, or a
   * human employee email at google.com / openai.com, must never match.
   */
  patterns: RegExp[];
}

export const KNOWN_TOOLS: ToolSignature[] = [
  {
    tool: "copilot",
    patterns: [/copilot@github\.com/i, /\bgithub copilot\b/i, /^[^:]*:\s*copilot\s*(<|$)/i, /\bgenerated (?:with|by) copilot\b/i],
  },
  {
    tool: "claude",
    patterns: [
      /noreply@anthropic\.com/i,
      /\bclaude code\b/i,
      /\bclaude (?:opus|sonnet|haiku)\b/i,
      /^[^:]*:\s*claude\s*(<|$)/i,
      /\bgenerated (?:with|by) claude\b/i,
    ],
  },
  {
    tool: "cursor",
    patterns: [/cursoragent/i, /@cursor\.com/i, /^[^:]*:\s*cursor\s*(<|$)/i, /\bgenerated (?:with|by) cursor\b/i],
  },
  {
    tool: "codex",
    patterns: [/\bopenai codex\b/i, /codex@openai\.com/i, /^[^:]*:\s*codex\s*(<|$)/i, /\bgenerated (?:with|by) codex\b/i],
  },
  {
    tool: "windsurf",
    patterns: [/\bcodeium\b/i, /^[^:]*:\s*windsurf\s*(<|$)/i, /\bgenerated (?:with|by) windsurf\b/i],
  },
  {
    tool: "gemini",
    patterns: [/\bgemini code assist\b/i, /^[^:]*:\s*gemini\s*(<|$)/i, /\bgenerated (?:with|by) gemini\b/i],
  },
  {
    tool: "aider",
    patterns: [/^[^:]*:\s*aider\s*(<|$)/i, /\bgenerated (?:with|by) aider\b/i, /aider@aider\.chat/i],
  },
  {
    tool: "devin",
    patterns: [/\bdevin ai\b/i, /@cognition\.ai/i, /devin\[bot\]/i, /\bgenerated (?:with|by) devin\b/i],
  },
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
  for (const sig of tools) {
    if (sig.patterns.some((re) => re.test(line))) return sig.tool;
  }
  return null;
}

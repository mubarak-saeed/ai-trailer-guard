import { execFileSync } from "node:child_process";
import { detect } from "@ai-trailer-guard/core";
import { CliError, EXIT } from "./output.js";

export interface ScanReport {
  totalCommits: number;
  taggedCommits: number;
  byTool: Record<string, number>;
}

export function scanHistory(cwd: string): ScanReport {
  let raw: string;
  try {
    raw = execFileSync("git", ["log", "--format=%H%x00%B%x1e"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const stderr = String((error as { stderr?: unknown }).stderr ?? "");
    if (/does not have any commits|ambiguous argument 'HEAD'|unknown revision/.test(stderr)) {
      // A repository with no commits yet has an empty, valid history.
      try {
        execFileSync("git", ["rev-parse", "--git-dir"], { cwd, stdio: "ignore" });
        return { totalCommits: 0, taggedCommits: 0, byTool: {} };
      } catch {
        // fall through to the clear error below
      }
    }
    throw new CliError(
      "Could not scan history: this is not a git repository.",
      EXIT.system,
      "Run 'atg scan' inside a git repository.",
    );
  }
  const records = raw.split("\x1e").map((r) => r.trim()).filter(Boolean);
  const byTool: Record<string, number> = {};
  let tagged = 0;
  for (const record of records) {
    const message = record.split("\x00")[1] ?? "";
    const findings = detect(message);
    if (findings.length) {
      tagged += 1;
      for (const tool of new Set(findings.map((f) => f.tool))) {
        byTool[tool] = (byTool[tool] ?? 0) + 1;
      }
    }
  }
  return { totalCommits: records.length, taggedCommits: tagged, byTool };
}

export function formatScan(report: ScanReport): string {
  const lines = [
    `Commits scanned: ${report.totalCommits}`,
    `Commits with AI trailers: ${report.taggedCommits}`,
  ];
  for (const [tool, count] of Object.entries(report.byTool).sort()) {
    lines.push(`  ${tool}: ${count}`);
  }
  lines.push("History was not modified.");
  return lines.join("\n");
}

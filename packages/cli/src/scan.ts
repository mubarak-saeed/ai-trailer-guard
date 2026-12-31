import { execFileSync } from "node:child_process";
import { detect } from "@ai-trailer-guard/core";

export interface ScanReport {
  totalCommits: number;
  taggedCommits: number;
  byTool: Record<string, number>;
}

export function scanHistory(cwd: string): ScanReport {
  const raw = execFileSync("git", ["log", "--format=%H%x00%B%x1e"], { cwd, encoding: "utf8" });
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

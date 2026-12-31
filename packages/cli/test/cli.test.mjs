import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../dist/index.js", import.meta.url));

function run(args, options = {}) {
  return spawnSync("node", [CLI, ...args], { encoding: "utf8", ...options });
}

test("check reports AI trailers and exits 1 in warn semantics", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-"));
  const file = join(dir, "msg.txt");
  writeFileSync(file, "feat: x\n\nCo-authored-by: Copilot <copilot@github.com>\n");
  const result = run(["check", file], { cwd: dir });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Copilot/);
});

test("clean removes AI trailers, keeps human ones", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-"));
  const file = join(dir, "pr.md");
  writeFileSync(file, "Title\n\nCo-authored-by: Jane <jane@example.com>\nGenerated with Claude Code\n");
  const result = run(["clean", file], { cwd: dir });
  assert.equal(result.status, 0);
  const text = readFileSync(file, "utf8");
  assert.match(text, /Jane/);
  assert.doesNotMatch(text, /Claude/);
});

test("scan counts tagged commits without modifying history", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-repo-"));
  const git = (args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  git(["init", "-q"]);
  git(["config", "user.email", "jane@example.com"]);
  git(["config", "user.name", "Jane"]);
  writeFileSync(join(dir, "a.txt"), "a");
  git(["add", "."]);
  git(["commit", "-qm", "feat: a\n\nCo-authored-by: Copilot <copilot@github.com>"]);
  writeFileSync(join(dir, "b.txt"), "b");
  git(["add", "."]);
  git(["commit", "-qm", "feat: b"]);
  const before = git(["rev-parse", "HEAD"]).trim();
  const result = run(["scan", "--json"], { cwd: dir });
  assert.equal(result.status, 0);
  const report = JSON.parse(result.stdout);
  assert.equal(report.totalCommits, 2);
  assert.equal(report.taggedCommits, 1);
  assert.equal(report.byTool.copilot, 1);
  assert.equal(git(["rev-parse", "HEAD"]).trim(), before);
});

test("install chains existing hooks and uninstall restores", () => {
  const home = mkdtempSync(join(tmpdir(), "atg-home-"));
  const previousHooks = join(home, "previous-hooks");
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const gitGlobal = (args) => spawnSync("git", ["config", "--global", ...args], { env, encoding: "utf8" });
  gitGlobal(["core.hooksPath", previousHooks]);
  assert.equal(run(["install"], { env }).status, 0);
  assert.match(run(["status"], { env }).stdout, /installed/);
  const hooksPath = gitGlobal(["--get", "core.hooksPath"]).stdout.trim();
  assert.match(hooksPath, /ai-trailer-guard/);
  assert.ok(existsSync(join(hooksPath, "commit-msg")));
  assert.equal(run(["uninstall"], { env }).status, 0);
  assert.equal(gitGlobal(["--get", "core.hooksPath"]).stdout.trim(), previousHooks);
});

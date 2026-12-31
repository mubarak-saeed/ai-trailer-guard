import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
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

test("help and version exit 0", () => {
  assert.equal(run(["--help"]).status, 0);
  const version = run(["--version"]);
  assert.equal(version.status, 0);
  assert.match(version.stdout, /^\d+\.\d+\.\d+/);
});

test("missing file is a clean system error, not a stack trace", () => {
  const result = run(["check", "/nonexistent/atg-msg.txt"]);
  assert.equal(result.status, 3);
  assert.match(result.stderr, /^ai-trailer-guard: /);
  assert.doesNotMatch(result.stderr, /at .*\.js:\d+/);
});

test("scan outside a repository is a clean error", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-norepo-"));
  const result = run(["scan"], { cwd: dir });
  assert.equal(result.status, 3);
  assert.doesNotMatch(result.stderr, /at .*\.js:\d+/);
});

test("policy file is found from a subdirectory", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-policy-"));
  const sub = join(dir, "sub");
  mkdirSync(sub);
  writeFileSync(join(dir, ".ai-trailer-guard.yml"), "mode: require\n");
  writeFileSync(join(dir, "msg.txt"), "feat: x\n");
  const env = { ...process.env, HOME: dir, USERPROFILE: dir };
  const result = spawnSync("node", [CLI, "check", join(dir, "msg.txt")], {
    cwd: sub,
    env,
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /requires AI disclosure/);
});

test("per-command help works three ways and leads with examples", () => {
  for (const args of [["help", "check"], ["check", "--help"], ["check", "-h"]]) {
    const result = run(args);
    assert.equal(result.status, 0, args.join(" "));
    assert.match(result.stdout, /^Examples:/);
    assert.match(result.stdout, /atg check -/);
  }
  assert.match(run(["help"]).stdout, /doctor/);
  assert.match(run(["--help"]).stdout, /Exit codes:/);
});

test("unknown command suggests the closest command and exits 2", () => {
  const result = run(["instal"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Did you mean "install"\?/);
  assert.match(result.stderr, /atg --help/);
  assert.equal(result.stdout, "");
});

test("unknown option is a usage error with a next step", () => {
  const result = run(["check", "--bogus"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Unknown option "--bogus"/);
  assert.match(result.stderr, /atg help check/);
});

test("check reads stdin with - and reports JSON", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-stdin-"));
  const env = { ...process.env, HOME: dir, USERPROFILE: dir };
  const input = "feat: x\n\nCo-authored-by: Copilot <copilot@github.com>\n";
  const human = run(["check", "-"], { cwd: dir, env, input });
  assert.equal(human.status, 1);
  const json = run(["check", "--json", "-"], { cwd: dir, env, input });
  assert.equal(json.status, 1);
  const parsed = JSON.parse(json.stdout);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.findings[0].tool, "copilot");
  const quiet = run(["check", "--quiet", "-"], { cwd: dir, env, input });
  assert.equal(quiet.status, 1);
  assert.equal(quiet.stdout, "");
});

test("clean reads stdin and writes cleaned text to stdout only", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-clean-stdin-"));
  const env = { ...process.env, HOME: dir, USERPROFILE: dir };
  const input = "Title\n\nCo-authored-by: Jane <jane@example.com>\nGenerated with Claude Code\n";
  const result = run(["clean", "-"], { cwd: dir, env, input });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Jane/);
  assert.doesNotMatch(result.stdout, /Claude|Removed/);
  assert.match(result.stderr, /Removed 1/);
});

test("clean --dry-run changes nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-dry-"));
  const file = join(dir, "pr.md");
  const original = "Title\n\nGenerated with Claude Code\n";
  writeFileSync(file, original);
  const result = run(["clean", "--dry-run", file], { cwd: dir });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Dry run: would remove 1/);
  assert.equal(readFileSync(file, "utf8"), original);
});

test("install --dry-run changes nothing", () => {
  const home = mkdtempSync(join(tmpdir(), "atg-home-dry-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const result = run(["install", "--dry-run"], { env });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Dry run: nothing was changed/);
  const hooksPath = spawnSync("git", ["config", "--global", "--get", "core.hooksPath"], { env, encoding: "utf8" });
  assert.notEqual(hooksPath.stdout.trim().includes("ai-trailer-guard"), true);
});

test("status --json is machine-readable", () => {
  const home = mkdtempSync(join(tmpdir(), "atg-home-status-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const result = run(["status", "--json"], { env });
  assert.equal(result.status, 0);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.installed, false);
  assert.equal(parsed.mode, "strip");
  assert.match(parsed.version, /^\d+\.\d+\.\d+$/);
});

test("doctor reports checks and next steps", () => {
  const home = mkdtempSync(join(tmpdir(), "atg-home-doctor-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const human = run(["doctor"], { cwd: home, env });
  assert.equal(human.status, 0);
  assert.match(human.stdout, /\[ok {2}\] node:/);
  assert.match(human.stdout, /Next: Run: atg install/);
  const json = run(["doctor", "--json"], { cwd: home, env });
  assert.equal(json.status, 0);
  const parsed = JSON.parse(json.stdout);
  assert.equal(parsed.ok, true);
  assert.ok(parsed.checks.some((check) => check.name === "policy"));
});

test("doctor fails on an invalid policy file", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-doctor-policy-"));
  writeFileSync(join(dir, ".ai-trailer-guard.yml"), "mode: bogus\n");
  const env = { ...process.env, HOME: dir, USERPROFILE: dir };
  const result = run(["doctor"], { cwd: dir, env });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /\[fail\] policy:/);
});

test("completion scripts cover every shell and both command names", () => {
  for (const shell of ["bash", "zsh", "fish", "powershell"]) {
    const result = run(["completion", shell]);
    assert.equal(result.status, 0, shell);
    assert.match(result.stdout, /atg/);
    assert.match(result.stdout, /ai-trailer-guard/);
    assert.match(result.stdout, /doctor/);
    assert.match(result.stdout, /dry-run/);
  }
  assert.equal(run(["completion", "tcsh"]).status, 2);
});

test("--no-color and NO_COLOR suppress color; FORCE_COLOR enables it", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-color-"));
  const env = { ...process.env, HOME: dir, USERPROFILE: dir, FORCE_COLOR: "1" };
  const input = "feat: x\n";
  const colored = run(["check", "-"], { cwd: dir, env, input });
  assert.match(colored.stdout, /\u001b\[/);
  const flag = run(["check", "--no-color", "-"], { cwd: dir, env, input });
  assert.doesNotMatch(flag.stdout, /\u001b\[/);
  const envOff = run(["check", "-"], { cwd: dir, env: { ...env, NO_COLOR: "1" }, input });
  assert.doesNotMatch(envOff.stdout, /\u001b\[/);
});

test("scan of an empty repository reports zero commits", () => {
  const dir = mkdtempSync(join(tmpdir(), "atg-empty-repo-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  const result = run(["scan", "--json"], { cwd: dir });
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(result.stdout).totalCommits, 0);
});

test("quiet suppresses informational success messages", () => {
  const home = mkdtempSync(join(tmpdir(), "atg-home-quiet-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  const result = run(["config", "set", "mode", "warn", "--quiet"], { env });
  assert.equal(result.status, 0);
  assert.equal(result.stdout, "");
  assert.equal(run(["config", "get", "mode"], { env }).stdout.trim(), "warn");
});

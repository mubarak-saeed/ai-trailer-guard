import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ACTION = fileURLToPath(new URL("../dist/index.js", import.meta.url));

function runAction(event, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "atg-action-"));
  const eventFile = join(dir, "event.json");
  writeFileSync(eventFile, JSON.stringify(event));
  return spawnSync("node", [ACTION], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, GITHUB_EVENT_PATH: eventFile, ...env },
  });
}

test("fails when PR body contains an AI trailer in warn mode", () => {
  const result = runAction({ pull_request: { title: "feat: x", body: "Generated with Claude Code" } });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /policy violations/);
});

test("passes clean PR text and human trailers", () => {
  const result = runAction({
    pull_request: { title: "feat: x", body: "Co-authored-by: Jane <jane@example.com>" },
  });
  assert.equal(result.status, 0);
});

test("require mode fails without disclosure", () => {
  const result = runAction(
    { pull_request: { title: "feat: x", body: "plain" } },
    { INPUT_MODE: "require" },
  );
  assert.equal(result.status, 1);
});

test("invalid mode input fails cleanly", () => {
  const result = runAction(
    { pull_request: { title: "feat: x", body: "plain" } },
    { INPUT_MODE: "bogus" },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Invalid mode/);
  assert.doesNotMatch(result.stderr, /at .*\.js:\d+/);
});

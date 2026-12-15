import test from "node:test";
import assert from "node:assert/strict";
import { assessSync } from "../src/lib/syncHealth.js";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const ago = (minutes) => new Date(NOW - minutes * 60000).toISOString();
const run = (outcome, minutes, extra = {}) => ({ outcome, started_at: ago(minutes + 1), finished_at: ago(minutes), ...extra });

test("no runs is not an alert", () => {
  assert.equal(assessSync([], NOW), null);
  assert.equal(assessSync(undefined, NOW), null);
});

test("a recent success is healthy", () => {
  assert.equal(assessSync([run("success", 10)], NOW), null);
});

test("a failed run is critical and counts consecutive failures from the newest", () => {
  const result = assessSync([run("failed", 5), run("failed", 20), run("success", 35), run("failed", 50)], NOW);
  assert.equal(result.level, "critical");
  assert.equal(result.consecutiveFailures, 2);
});

test("a single failure is critical with a count of one", () => {
  assert.equal(assessSync([run("failed", 5)], NOW).consecutiveFailures, 1);
});

test("partial and blocked runs are warnings", () => {
  assert.equal(assessSync([run("partial", 5)], NOW).level, "warning");
  assert.equal(assessSync([run("blocked", 5)], NOW).level, "warning");
});

test("an old success is a warning that names the minutes", () => {
  const result = assessSync([run("success", 60)], NOW);
  assert.equal(result.level, "warning");
  assert.match(result.message, /60 minutes ago/);
});

test("exactly the stale limit is still healthy; one minute more is not", () => {
  assert.equal(assessSync([run("success", 45)], NOW), null);
  assert.equal(assessSync([run("success", 46)], NOW).level, "warning");
});

test("the error summary is clipped to 160 characters", () => {
  const result = assessSync([run("failed", 5, { error_summary: "x".repeat(400) })], NOW);
  assert.ok(result.message.endsWith("x".repeat(160)));
  assert.ok(!result.message.includes("x".repeat(161)));
});

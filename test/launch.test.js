import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { launchApp } from "../adapters/launch.js";

test("detached launch reports process creation independently of the exit code", async () => {
  await launchApp(process.execPath, ["-e", "process.exit(7)"], {});
});

test("launch reports a missing executable and applies the launcher timeout", async () => {
  const directory = await mkdtemp(join(tmpdir(), "uca-launch-"));
  try {
    await assert.rejects(launchApp(join(directory, "missing"), [], {}), { code: "ENOENT" });
    await assert.rejects(
      launchApp(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { timeoutMs: 100 }, true),
      { killed: true }
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

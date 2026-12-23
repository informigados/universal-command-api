import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("CLI writes one result per input line in order before exiting", () => {
  const cli = fileURLToPath(new URL("../cli/cli.js", import.meta.url));
  const result = spawnSync(process.execPath, [cli], {
    input: "open unknown-app\r\nunknown command\r\n",
    encoding: "utf8",
    timeout: 10000
  });

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split(/\r?\n/).map(JSON.parse), [
    { ok: false, error: "APP_NOT_FOUND" },
    { ok: false, error: "COMMAND_NOT_RECOGNIZED" }
  ]);
});

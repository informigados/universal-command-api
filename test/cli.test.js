import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("CLI writes one result per input line in order before exiting", async (t) => {
  const workspace = await mkdtemp(join(tmpdir(), "uca-cli-"));
  t.after(() => rm(workspace, { recursive: true, force: true }));
  await writeFile(join(workspace, "notes.txt"), "");
  const cli = fileURLToPath(new URL("../cli/cli.js", import.meta.url));
  const result = spawnSync(process.execPath, [cli], {
    env: { ...process.env, UCA_WORKSPACE_ROOT: workspace },
    input: "open unknown-app\r\nlistar pasta .\r\nbuscar arquivo notes\r\nunknown command\r\n",
    encoding: "utf8",
    timeout: 10000
  });

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const [missing, listing, search, unknown] = result.stdout.trim().split(/\r?\n/).map(JSON.parse);
  assert.deepEqual(missing, { ok: false, error: "APP_NOT_FOUND" });
  assert.equal(listing.intent, "list_directory");
  assert.deepEqual(listing.entries, [{ name: "notes.txt", type: "file" }]);
  assert.equal(search.intent, "search_file");
  assert.deepEqual(search.matches, ["notes.txt"]);
  assert.deepEqual(unknown, { ok: false, error: "COMMAND_NOT_RECOGNIZED" });
});

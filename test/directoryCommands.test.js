import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { execute } from "../index.js";

test("list_directory preserves paths and lists sorted immediate entries in three languages", async (t) => {
  const workspaceRoot = await mkdtemp(path.join(tmpdir(), "uca-directory-"));
  t.after(() => rm(workspaceRoot, { recursive: true, force: true }));
  const folder = path.join(workspaceRoot, "Reports  2026");
  await mkdir(path.join(folder, "Archive"), { recursive: true });
  await writeFile(path.join(folder, "Summary.txt"), "example");

  for (const prefix of ["LIST DIRECTORY", "listar diretório", "listar carpeta"]) {
    const result = await execute(`${prefix} Reports  2026`, { workspaceRoot, system: "windows" });
    assert.deepEqual(result, {
      ok: true,
      intent: "list_directory",
      system: "windows",
      path: "Reports  2026",
      entries: [{ name: "Archive", type: "directory" }, { name: "Summary.txt", type: "file" }]
    });
  }

  const root = await execute("list directory .", { workspaceRoot });
  assert.deepEqual(root.entries, [{ name: "Reports  2026", type: "directory" }]);
});

test("list_directory rejects disabled access, path escapes, and directory links", async (t) => {
  const sandbox = await mkdtemp(path.join(tmpdir(), "uca-directory-policy-"));
  t.after(() => rm(sandbox, { recursive: true, force: true }));
  const workspaceRoot = path.join(sandbox, "workspace");
  const sibling = path.join(sandbox, "workspace-other");
  await mkdir(workspaceRoot);
  await mkdir(sibling);
  await writeFile(path.join(workspaceRoot, "note.txt"), "");
  await writeFile(path.join(sibling, "outside-note.txt"), "");
  await symlink(sibling, path.join(workspaceRoot, "linked"), process.platform === "win32" ? "junction" : "dir");

  assert.deepEqual(await execute("list directory .", { workspaceRoot: "" }), {
    ok: false, error: "COMMAND_DISABLED"
  });
  assert.deepEqual(await execute("list directory .", { workspaceRoot: "relative" }), {
    ok: false, error: "INVALID_WORKSPACE_ROOT"
  });
  for (const input of ["../workspace-other", "..\\workspace-other", "/etc", "C:\\Windows", "note.txt:stream"]) {
    assert.deepEqual(await execute(`list directory ${input}`, { workspaceRoot }), {
      ok: false, error: "INVALID_PARAMS"
    }, input);
  }
  for (const [input, error] of [
    ["linked", "PATH_NOT_ALLOWED"],
    ["linked/nested", "PATH_NOT_ALLOWED"],
    ["note.txt", "NOT_A_DIRECTORY"],
    ["missing", "DIRECTORY_NOT_FOUND"]
  ]) {
    assert.deepEqual(await execute(`list directory ${input}`, { workspaceRoot }), { ok: false, error });
  }

  const search = await execute("find file note", { workspaceRoot });
  assert.deepEqual(search.matches, ["note.txt"]);
  assert.equal(search.truncated, false);
});

test("list_directory bounds the response size", async (t) => {
  const workspaceRoot = await mkdtemp(path.join(tmpdir(), "uca-directory-limit-"));
  t.after(() => rm(workspaceRoot, { recursive: true, force: true }));
  await Promise.all(Array.from({ length: 200 }, (_, index) => writeFile(path.join(workspaceRoot, String(index)), "")));
  const result = await execute("list directory .", { workspaceRoot });
  assert.equal(result.entries.length, 200);
  await writeFile(path.join(workspaceRoot, "extra"), "");
  assert.deepEqual(await execute("list directory .", { workspaceRoot }), {
    ok: false, error: "DIRECTORY_TOO_LARGE"
  });
});

test("search_file finds nested files by a literal case-insensitive name fragment", async (t) => {
  const workspaceRoot = await mkdtemp(path.join(tmpdir(), "uca-search-"));
  t.after(() => rm(workspaceRoot, { recursive: true, force: true }));
  await mkdir(path.join(workspaceRoot, "nested", "report [1]"), { recursive: true });
  await writeFile(path.join(workspaceRoot, "nested", "Report [1].txt"), "");
  await writeFile(path.join(workspaceRoot, "Other.txt"), "");

  for (const prefix of ["SEARCH FILE", "buscar arquivo", "buscar archivo"]) {
    assert.deepEqual(await execute(`${prefix} REPORT [1]`, { workspaceRoot, system: "linux" }), {
      ok: true,
      intent: "search_file",
      system: "linux",
      query: "REPORT [1]",
      matches: ["nested/Report [1].txt"],
      truncated: false
    });
  }

  const missing = await execute("find file unknown", { workspaceRoot });
  assert.deepEqual(missing.matches, []);
  assert.equal(missing.truncated, false);
  assert.deepEqual(await execute("find file ../Report", { workspaceRoot }), {
    ok: false, error: "INVALID_PARAMS"
  });
  assert.deepEqual(await execute("find file Report", { workspaceRoot: "" }), {
    ok: false, error: "COMMAND_DISABLED"
  });
});

test("search_file reports truncated results when more than 100 files match", async (t) => {
  const workspaceRoot = await mkdtemp(path.join(tmpdir(), "uca-search-limit-"));
  t.after(() => rm(workspaceRoot, { recursive: true, force: true }));
  await Promise.all(Array.from({ length: 100 }, (_, index) => writeFile(path.join(workspaceRoot, `match-${index}`), "")));
  const complete = await execute("find file match-", { workspaceRoot });
  assert.equal(complete.matches.length, 100);
  assert.equal(complete.truncated, false);

  await writeFile(path.join(workspaceRoot, "match-extra"), "");
  const truncated = await execute("find file match-", { workspaceRoot });
  assert.equal(truncated.matches.length, 100);
  assert.equal(truncated.truncated, true);
});

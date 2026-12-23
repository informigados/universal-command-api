import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createApp } from "../api/server.js";
import { configureLogger } from "../core/logger.js";
import { execute } from "../index.js";

test("HTTP command contract and request validation", async (t) => {
  configureLogger({ toConsole: false, toFile: false });
  const workspaceRoot = await mkdtemp(join(tmpdir(), "uca-api-"));
  t.after(() => rm(workspaceRoot, { recursive: true, force: true }));
  await writeFile(join(workspaceRoot, "readme.txt"), "example");
  const launches = [];
  const server = createApp({
    executeText: (text) => execute(text, {
      system: "windows",
      workspaceRoot,
      run: async (command) => launches.push(command)
    })
  }).listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function post(body, headers = {}) {
    return new Promise((resolve, reject) => {
      const req = request(`${baseUrl}/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers }
      }, (res) => {
        res.setEncoding("utf8");
        let data = "";
        res.on("data", (chunk) => { data += chunk; });
        res.on("error", reject);
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, requestId: res.headers["x-request-id"], body: JSON.parse(data) });
          } catch (error) {
            reject(error);
          }
        });
      });
      req.on("error", reject);
      req.end(body);
    });
  }

  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true });

  const acceptedBody = JSON.stringify({ text: "Iniciar aplicación Bloc de notas" });
  const { status, requestId, body } = await post(acceptedBody);
  assert.equal(status, 200);
  assert.ok(requestId);
  assert.deepEqual(body, {
    ok: true,
    requestId,
    result: { intent: "open_app", system: "windows", app: "notepad", command: "notepad.exe" }
  });

  const listing = await post(JSON.stringify({ text: "list directory ." }));
  assert.equal(listing.status, 200);
  assert.ok(listing.requestId);
  assert.deepEqual(listing.body, {
    ok: true,
    requestId: listing.requestId,
    result: {
      intent: "list_directory",
      system: "windows",
      path: ".",
      entries: [{ name: "readme.txt", type: "file" }]
    }
  });

  const search = await post(JSON.stringify({ text: "find file README" }));
  assert.equal(search.status, 200);
  assert.ok(search.requestId);
  assert.deepEqual(search.body, {
    ok: true,
    requestId: search.requestId,
    result: {
      intent: "search_file",
      system: "windows",
      query: "README",
      matches: ["readme.txt"],
      truncated: false
    }
  });

  const rejectedRequests = [
    ["{", {}, 400, "INVALID_REQUEST_BODY"],
    ["{}", {}, 400, "INVALID_REQUEST_BODY"],
    [JSON.stringify({ text: " ".repeat(256) + "open notepad" }), {}, 413, "INPUT_TOO_LONG"],
    [JSON.stringify({ text: "x".repeat(2048) }), {}, 413, "INPUT_TOO_LONG"],
    [JSON.stringify({ text: "open unknown-app" }), {}, 404, "APP_NOT_FOUND"],
    [JSON.stringify({ text: "list directory missing" }), {}, 404, "DIRECTORY_NOT_FOUND"],
    [acceptedBody, { "Content-Type": "text/plain" }, 415, "UNSUPPORTED_MEDIA_TYPE"],
    [acceptedBody, { "Content-Encoding": "gzip" }, 415, "UNSUPPORTED_MEDIA_TYPE"],
    [acceptedBody, { Host: "example.com" }, 403, "REQUEST_NOT_LOCAL"],
    [acceptedBody, { Origin: "https://example.com" }, 403, "REQUEST_NOT_LOCAL"]
  ];
  for (const [input, headers, expectedStatus, error] of rejectedRequests) {
    const response = await post(input, headers);
    assert.equal(response.status, expectedStatus, error);
    assert.ok(response.requestId);
    assert.deepEqual(response.body, { ok: false, error, requestId: response.requestId });
  }
  assert.deepEqual(launches, ["notepad.exe"]);
});

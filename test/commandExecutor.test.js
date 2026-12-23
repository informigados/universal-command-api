import test from "node:test";
import assert from "node:assert/strict";
import { executeCommand } from "../core/commandExecutor.js";

test("executeCommand should execute open_app and return structured response", async () => {
  let receivedCommand = null;

  const result = await executeCommand(
    {
      intent: "open_app",
      params: { app: "notepad" }
    },
    {
      system: "windows",
      run: async (command) => {
        receivedCommand = command;
      }
    }
  );

  assert.equal(receivedCommand, "notepad.exe");
  assert.deepEqual(result, {
    ok: true,
    intent: "open_app",
    system: "windows",
    app: "notepad",
    command: "notepad.exe"
  });
});

test("executeCommand should resolve alias to canonical app key", async () => {
  const result = await executeCommand(
    {
      intent: "open_app",
      params: { app: "bloco de notas" }
    },
    {
      system: "windows",
      run: async () => {}
    }
  );

  assert.equal(result.ok, true);
  assert.equal(result.app, "notepad");
});

test("executeCommand should fail for unsupported system", async () => {
  const result = await executeCommand(
    {
      intent: "open_app",
      params: { app: "notepad" }
    },
    {
      system: "unknown",
      run: async () => {}
    }
  );

  assert.deepEqual(result, {
    ok: false,
    error: "UNSUPPORTED_SYSTEM"
  });
});

test("executeCommand should fail when app is not found", async () => {
  const result = await executeCommand(
    {
      intent: "open_app",
      params: { app: "nonexistent-app" }
    },
    {
      system: "windows",
      run: async () => {}
    }
  );

  assert.deepEqual(result, {
    ok: false,
    error: "APP_NOT_FOUND"
  });
});

test("executeCommand should fail with EXECUTION_FAILED when adapter run fails", async () => {
  const result = await executeCommand(
    {
      intent: "open_app",
      params: { app: "notepad" }
    },
    {
      system: "windows",
      run: async () => {
        throw new Error("failed");
      }
    }
  );

  assert.deepEqual(result, {
    ok: false,
    error: "EXECUTION_FAILED"
  });
});

test("executeCommand should forward timeout option to adapter run", async () => {
  let receivedTimeout = null;

  const result = await executeCommand(
    {
      intent: "open_app",
      params: { app: "notepad" }
    },
    {
      system: "windows",
      timeoutMs: 1500,
      run: async (_command, runOptions) => {
        receivedTimeout = runOptions.timeoutMs;
      }
    }
  );

  assert.equal(receivedTimeout, 1500);
  assert.equal(result.ok, true);
});

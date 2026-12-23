import test from "node:test";
import assert from "node:assert/strict";
import { resolveIntent } from "../core/intentResolver.js";

test("resolveIntent should return COMMAND_NOT_RECOGNIZED for null input", () => {
  const result = resolveIntent(null);
  assert.deepEqual(result, { ok: false, error: "COMMAND_NOT_RECOGNIZED" });
});

test("resolveIntent should validate unknown intent", () => {
  const result = resolveIntent({
    intent: "shutdown",
    params: {}
  });

  assert.deepEqual(result, { ok: false, error: "UNKNOWN_INTENT" });
});

test("resolveIntent should validate required params", () => {
  const result = resolveIntent({
    intent: "open_app",
    params: {}
  });

  assert.deepEqual(result, { ok: false, error: "INVALID_PARAMS" });
});

test("resolveIntent should return normalized intent data", () => {
  const result = resolveIntent({
    intent: "open_app",
    params: { app: "notepad" }
  });

  assert.deepEqual(result, {
    ok: true,
    intentData: {
      intent: "open_app",
      params: { app: "notepad" }
    }
  });
});

test("resolveIntent should reject unsafe app params", () => {
  const result = resolveIntent({
    intent: "open_app",
    params: { app: "notepad; rm -rf /" }
  });

  assert.deepEqual(result, {
    ok: false,
    error: "INVALID_PARAMS"
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import { parseCommand } from "../parser/nlpParser.js";

test("parseCommand should parse English expression", () => {
  const result = parseCommand("open notepad");

  assert.deepEqual(result, {
    intent: "open_app",
    params: {
      app: "notepad"
    }
  });
});

test("parseCommand should parse Portuguese expression with extra spaces", () => {
  const result = parseCommand("  abrir    browser  ");

  assert.deepEqual(result, {
    intent: "open_app",
    params: {
      app: "browser"
    }
  });
});

test("parseCommand should parse Spanish expression", () => {
  const result = parseCommand("iniciar aplicacion notepad");

  assert.deepEqual(result, {
    intent: "open_app",
    params: {
      app: "notepad"
    }
  });
});

test("parseCommand should return null for unknown command", () => {
  const result = parseCommand("delete file report.txt");
  assert.equal(result, null);
});

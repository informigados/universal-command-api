import test from "node:test";
import assert from "node:assert/strict";
import { execute } from "../index.js";

test("execute maps PT, EN and ES to the native editor for each desktop platform", async () => {
  const inputs = ["abrir bloco de notas", "open text editor", "abre el bloc de notas"];
  const commands = { windows: "notepad.exe", linux: "gedit", mac: "open -a TextEdit" };

  for (const input of inputs) {
    for (const [system, command] of Object.entries(commands)) {
      const result = await execute(input, {
        system,
        run: async (actual) => assert.equal(actual, command)
      });
      assert.deepEqual(result, { ok: true, intent: "open_app", system, app: "notepad", command });
    }
  }
});

test("execute should reject too long input", async () => {
  const text = "a".repeat(257);
  const result = await execute(text, { system: "windows", run: async () => {} });

  assert.deepEqual(result, {
    ok: false,
    error: "INPUT_TOO_LONG"
  });
});

test("execute should reject empty input", async () => {
  const result = await execute("   ", { system: "windows", run: async () => {} });

  assert.deepEqual(result, {
    ok: false,
    error: "EMPTY_INPUT"
  });
});

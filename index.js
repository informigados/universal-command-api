import { parseCommand } from "./parser/nlpParser.js";
import { resolveIntent } from "./core/intentResolver.js";
import { executeCommand } from "./core/commandExecutor.js";
import { validateInputText } from "./core/securityPolicy.js";

export async function execute(text, options = {}) {
  const validation = validateInputText(text);

  if (!validation.ok) {
    return {
      ok: false,
      error: validation.error
    };
  }

  try {
    const parsed = parseCommand(validation.text);
    const resolved = resolveIntent(parsed);

    if (!resolved.ok) {
      return {
        ok: false,
        error: resolved.error
      };
    }

    return await executeCommand(resolved.intentData, options);
  } catch {
    return {
      ok: false,
      error: "INTERNAL_ERROR"
    };
  }
}

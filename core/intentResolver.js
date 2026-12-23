import { createRequire } from "module";
import {
  normalizeWhitespace, validateAppParam, validateDirectoryParam, validateSearchParam
} from "./securityPolicy.js";

const require = createRequire(import.meta.url);
const commands = require("../registry/commands.json");

export function resolveIntent(parsedCommand) {
  if (!parsedCommand) {
    return {
      ok: false,
      error: "COMMAND_NOT_RECOGNIZED"
    };
  }

  if (!Object.hasOwn(commands, parsedCommand.intent)) {
    return {
      ok: false,
      error: "UNKNOWN_INTENT"
    };
  }

  const intentDef = commands[parsedCommand.intent];
  const requiredParams = intentDef.params ?? [];
  const params = parsedCommand.params ?? {};
  const normalizedParams = {};

  for (const paramName of requiredParams) {
    const value = params[paramName];

    if (typeof value !== "string" || !value.trim()) {
      return {
        ok: false,
        error: "INVALID_PARAMS"
      };
    }

    const normalizedValue = paramName === "app" ? normalizeWhitespace(value).toLowerCase() : value;

    if ((paramName === "app" && !validateAppParam(normalizedValue)) ||
        (paramName === "path" && !validateDirectoryParam(normalizedValue)) ||
        (paramName === "name" && !validateSearchParam(normalizedValue))) {
      return {
        ok: false,
        error: "INVALID_PARAMS"
      };
    }

    normalizedParams[paramName] = normalizedValue;
  }

  return {
    ok: true,
    intentData: {
      intent: parsedCommand.intent,
      params: normalizedParams
    }
  };
}

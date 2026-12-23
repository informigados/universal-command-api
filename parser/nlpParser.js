import { createRequire } from "module";
import { validateInputText } from "../core/securityPolicy.js";

const require = createRequire(import.meta.url);
const expressions = require("../registry/expressions.json");

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compilePattern(pattern) {
  const placeholderRegex = /{([a-zA-Z_][a-zA-Z0-9_]*)}/g;
  const keys = [];
  let source = "^";
  let lastIndex = 0;
  let match;

  while ((match = placeholderRegex.exec(pattern)) !== null) {
    const staticPart = pattern.slice(lastIndex, match.index);
    source += escapeRegExp(staticPart).replace(/\s+/g, "\\s+");
    source += "(.+?)";
    keys.push(match[1]);
    lastIndex = match.index + match[0].length;
  }

  const rest = pattern.slice(lastIndex);
  source += escapeRegExp(rest).replace(/\s+/g, "\\s+");
  source += "$";

  return {
    regex: new RegExp(source, "i"),
    keys
  };
}

const compiledExpressions = Object.entries(expressions).map(([intent, patterns]) => {
  const orderedPatterns = [...patterns].sort((a, b) => b.length - a.length);

  return {
    intent,
    patterns: orderedPatterns.map((pattern) => compilePattern(pattern))
  };
});

export function parseCommand(text) {
  const validation = validateInputText(text);

  if (!validation.ok) {
    return null;
  }

  for (const entry of compiledExpressions) {
    const input = entry.intent === "open_app" ? validation.text.toLowerCase() : text.trim();
    for (const pattern of entry.patterns) {
      const match = input.match(pattern.regex);

      if (!match) {
        continue;
      }

      const params = {};

      pattern.keys.forEach((key, index) => {
        const value = match[index + 1];
        params[key] = key === "app" ? value.trim().toLowerCase() : value;
      });

      return {
        intent: entry.intent,
        params
      };
    }
  }

  return null;
}

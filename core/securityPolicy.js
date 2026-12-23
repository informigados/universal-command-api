export const MAX_INPUT_LENGTH = 256;
export const MAX_APP_PARAM_LENGTH = 64;
export const EXECUTION_TIMEOUT_MS = 10000;

const APP_PARAM_PATTERN = /^[\p{L}\p{N} _.-]+$/u;

export function normalizeWhitespace(value) {
  return value.trim().replace(/\s+/g, " ").normalize("NFC");
}

export function validateInputText(value) {
  if (typeof value !== "string") {
    return { ok: false, error: "INVALID_INPUT_TYPE" };
  }

  if (value.length > MAX_INPUT_LENGTH) {
    return { ok: false, error: "INPUT_TOO_LONG" };
  }

  const normalized = normalizeWhitespace(value);

  if (!normalized) {
    return { ok: false, error: "EMPTY_INPUT" };
  }

  return { ok: true, text: normalized };
}

export function validateAppParam(value) {
  if (typeof value !== "string") {
    return false;
  }

  const normalized = normalizeWhitespace(value);

  if (!normalized || normalized.length > MAX_APP_PARAM_LENGTH) {
    return false;
  }

  return APP_PARAM_PATTERN.test(normalized);
}

export function validateDirectoryParam(value) {
  if (value === ".") {
    return true;
  }

  if (typeof value !== "string" || value.length > MAX_INPUT_LENGTH ||
      /[<>:"|?*\u0000-\u001f]/u.test(value)) {
    return false;
  }

  return value.split(/[\\/]/).every((part) => part.length > 0 && !/[. ]$/.test(part));
}

export function validateSearchParam(value) {
  return typeof value === "string" && Boolean(value.trim()) &&
    value.length <= MAX_INPUT_LENGTH && !/[\\/\u0000-\u001f]/u.test(value);
}

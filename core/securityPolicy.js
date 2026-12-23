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

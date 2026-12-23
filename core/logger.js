import fs from "fs";
import path from "path";

const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
};

let runtime = null;

function parseBool(value, fallback) {
  if (value === undefined) {
    return fallback;
  }

  const normalized = String(value).trim().toLowerCase();

  if (["1", "true", "yes", "on"].includes(normalized)) {
    return true;
  }

  if (["0", "false", "no", "off"].includes(normalized)) {
    return false;
  }

  return fallback;
}

function parsePositiveInt(value, fallback) {
  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function loadConfigFromEnv() {
  return {
    level: process.env.UCA_LOG_LEVEL,
    pretty: parseBool(process.env.UCA_LOG_PRETTY, false),
    toConsole: parseBool(process.env.UCA_LOG_TO_CONSOLE, true),
    toFile: parseBool(process.env.UCA_LOG_TO_FILE, false),
    filePath: process.env.UCA_LOG_FILE_PATH,
    maxBytes: parsePositiveInt(process.env.UCA_LOG_MAX_BYTES, 5 * 1024 * 1024),
    maxFiles: parsePositiveInt(process.env.UCA_LOG_MAX_FILES, 5),
    serviceName: process.env.UCA_SERVICE_NAME
  };
}

function normalizeConfig(config) {
  const level = Object.hasOwn(LEVELS, config.level) ? config.level : "info";
  const serviceName =
    typeof config.serviceName === "string" && config.serviceName.trim()
      ? config.serviceName.trim()
      : "uca";

  const toFile = Boolean(config.toFile);
  const rawFilePath =
    typeof config.filePath === "string" && config.filePath.trim()
      ? config.filePath.trim()
      : path.join(process.cwd(), "logs", "uca.log");

  return {
    level,
    pretty: Boolean(config.pretty),
    toConsole: Boolean(config.toConsole),
    toFile,
    filePath: path.resolve(rawFilePath),
    maxBytes: parsePositiveInt(config.maxBytes, 5 * 1024 * 1024),
    maxFiles: parsePositiveInt(config.maxFiles, 5),
    serviceName
  };
}

function ensureLogDirectory(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function getFileSize(filePath) {
  try {
    const stats = fs.statSync(filePath);
    return stats.size;
  } catch {
    return 0;
  }
}

function createRuntime(config) {
  return {
    config,
    fileSize: config.toFile ? getFileSize(config.filePath) : 0
  };
}

function getRuntime() {
  if (!runtime) {
    runtime = createRuntime(normalizeConfig(loadConfigFromEnv()));
  }

  return runtime;
}

function shouldLog(config, level) {
  return LEVELS[level] >= LEVELS[config.level];
}

function rotateFiles(filePath, maxFiles) {
  const oldest = `${filePath}.${maxFiles}`;

  if (fs.existsSync(oldest)) {
    fs.rmSync(oldest, { force: true });
  }

  for (let index = maxFiles - 1; index >= 1; index -= 1) {
    const source = `${filePath}.${index}`;
    const target = `${filePath}.${index + 1}`;

    if (fs.existsSync(source)) {
      if (fs.existsSync(target)) {
        fs.rmSync(target, { force: true });
      }
      fs.renameSync(source, target);
    }
  }

  if (fs.existsSync(filePath)) {
    const next = `${filePath}.1`;

    if (fs.existsSync(next)) {
      fs.rmSync(next, { force: true });
    }

    fs.renameSync(filePath, `${filePath}.1`);
  }
}

function maybeRotate(runtimeState, nextLineBytes) {
  const { config } = runtimeState;

  if (!config.toFile) {
    return;
  }

  if (runtimeState.fileSize + nextLineBytes <= config.maxBytes) {
    return;
  }

  rotateFiles(config.filePath, config.maxFiles);
  runtimeState.fileSize = 0;
}

function formatPayload(config, payload) {
  if (!config.pretty) {
    return JSON.stringify(payload);
  }

  const { ts, level, event, ...rest } = payload;
  const details = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
  return `[${ts}] ${level.toUpperCase()} ${event}${details}`;
}

function writeLine(runtimeState, level, line) {
  const { config } = runtimeState;
  const lineWithBreak = `${line}\n`;

  if (config.toConsole) {
    if (level === "error") {
      console.error(line);
    } else {
      console.log(line);
    }
  }

  if (config.toFile) {
    ensureLogDirectory(config.filePath);
    const nextLineBytes = Buffer.byteLength(lineWithBreak, "utf8");
    maybeRotate(runtimeState, nextLineBytes);
    fs.appendFileSync(config.filePath, lineWithBreak, "utf8");
    runtimeState.fileSize += nextLineBytes;
  }
}

function emit(level, event, data = {}) {
  const runtimeState = getRuntime();
  const { config } = runtimeState;

  if (!shouldLog(config, level)) {
    return;
  }

  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    service: config.serviceName,
    pid: process.pid,
    ...data
  };

  const line = formatPayload(config, payload);

  try {
    writeLine(runtimeState, level, line);
  } catch (error) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: "error",
        event: "logger_write_failed",
        service: config.serviceName,
        message: error?.message
      })
    );
  }
}

export function configureLogger(overrides = {}) {
  const envConfig = loadConfigFromEnv();
  runtime = createRuntime(normalizeConfig({ ...envConfig, ...overrides }));
}

export function getLoggerConfig() {
  return { ...getRuntime().config };
}

export function logDebug(event, data) {
  emit("debug", event, data);
}

export function logInfo(event, data) {
  emit("info", event, data);
}

export function logWarn(event, data) {
  emit("warn", event, data);
}

export function logError(event, data) {
  emit("error", event, data);
}

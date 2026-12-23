import { createRequire } from "module";
import { execute as executeWindows } from "../adapters/windows.js";
import { execute as executeLinux } from "../adapters/linux.js";
import { execute as executeMac } from "../adapters/mac.js";
import { getSystem } from "./systemDetector.js";
import { listDirectory, searchFile } from "./directoryCommands.js";
import { normalizeWhitespace, validateAppParam } from "./securityPolicy.js";

const require = createRequire(import.meta.url);
const commands = require("../registry/commands.json");
const apps = require("../registry/apps.json");

function resolveAppKey(rawApp) {
  const normalized = normalizeWhitespace(rawApp).toLowerCase();

  if (Object.hasOwn(apps, normalized)) {
    return normalized;
  }

  for (const [appKey, config] of Object.entries(apps)) {
    const aliases = (config.aliases ?? []).map((alias) =>
      normalizeWhitespace(alias).toLowerCase()
    );

    if (aliases.includes(normalized)) {
      return appKey;
    }
  }

  return null;
}

function getAdapter(system) {
  if (system === "windows") {
    return executeWindows;
  }

  if (system === "linux") {
    return executeLinux;
  }

  if (system === "mac") {
    return executeMac;
  }

  return null;
}

export async function executeCommand(intentData, options = {}) {
  const system = options.system ?? getSystem();

  if (!intentData || typeof intentData.intent !== "string") {
    return {
      ok: false,
      error: "INVALID_INTENT_DATA"
    };
  }

  if (!Object.hasOwn(commands, intentData.intent)) {
    return {
      ok: false,
      error: "UNKNOWN_INTENT"
    };
  }

  if (intentData.intent === "list_directory") {
    const workspaceRoot = options.workspaceRoot ?? process.env.UCA_WORKSPACE_ROOT;
    return listDirectory(intentData.params?.path, workspaceRoot, system);
  }

  if (intentData.intent === "search_file") {
    const workspaceRoot = options.workspaceRoot ?? process.env.UCA_WORKSPACE_ROOT;
    return searchFile(intentData.params?.name, workspaceRoot, system);
  }

  if (intentData.intent !== "open_app") {
    return {
      ok: false,
      error: "INTENT_NOT_IMPLEMENTED"
    };
  }

  const adapter = getAdapter(system);

  if (!adapter) {
    return {
      ok: false,
      error: "UNSUPPORTED_SYSTEM"
    };
  }

  const rawApp = intentData.params?.app;
  if (!validateAppParam(rawApp)) {
    return {
      ok: false,
      error: "INVALID_PARAMS"
    };
  }

  const app = resolveAppKey(rawApp);

  if (!app) {
    return {
      ok: false,
      error: "APP_NOT_FOUND"
    };
  }

  const launch = apps[app][system];

  if (launch === undefined) {
    return {
      ok: false,
      error: "APP_NOT_SUPPORTED_ON_SYSTEM"
    };
  }

  if (!launch || typeof launch.file !== "string" || !launch.file.trim() ||
      /[\u0000\r\n]/.test(launch.file) || !Array.isArray(launch.args) ||
      launch.args.some((arg) => typeof arg !== "string" || /[\u0000\r\n]/.test(arg))) {
    return {
      ok: false,
      error: "INVALID_APP_COMMAND"
    };
  }

  const command = [launch.file, ...launch.args].join(" ");
  try {
    await adapter(launch, { run: options.run, timeoutMs: options.timeoutMs, command });

    return {
      ok: true,
      intent: "open_app",
      system,
      app,
      command
    };
  } catch {
    return {
      ok: false,
      error: "EXECUTION_FAILED"
    };
  }
}

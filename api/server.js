import express from "express";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";
import { execute } from "../index.js";
import { isServerError, toHttpStatus } from "../core/errorPolicy.js";
import { getLoggerConfig, logError, logInfo, logWarn } from "../core/logger.js";

const HOST = "127.0.0.1";
const LOOPBACK_HOST = /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/i;

function validateCommandRequest(req, res, next) {
  const host = req.headers.host ?? "";
  const origin = req.headers.origin;
  if (!LOOPBACK_HOST.test(host) || (origin && origin !== `http://${host.toLowerCase()}`)) {
    logWarn("request_rejected", { requestId: req.requestId, error: "REQUEST_NOT_LOCAL" });
    res.status(403).json({ ok: false, error: "REQUEST_NOT_LOCAL", requestId: req.requestId });
    return;
  }

  if (req.is("application/json") === false) {
    logWarn("request_rejected", { requestId: req.requestId, error: "UNSUPPORTED_MEDIA_TYPE" });
    res.status(415).json({ ok: false, error: "UNSUPPORTED_MEDIA_TYPE", requestId: req.requestId });
    return;
  }

  next();
}

export function createApp({ executeText = execute } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.disable("query parser");

  app.use((req, res, next) => {
    req.requestId = randomUUID();
    req.startedAt = Date.now();
    res.setHeader("x-request-id", req.requestId);
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  const parseJson = express.json({ limit: "2kb", inflate: false });
  app.post("/command", validateCommandRequest, parseJson, async (req, res, next) => {
    const requestId = req.requestId;
    const text = req.body?.text;

    if (typeof text !== "string") {
      const payload = {
        ok: false,
        error: "INVALID_REQUEST_BODY",
        requestId
      };

      logWarn("invalid_request_body", { requestId, path: req.path });
      res.status(toHttpStatus(payload.error)).json(payload);
      return;
    }

    let result;
    try {
      result = await executeText(text);
    } catch (error) {
      next(error);
      return;
    }

    if (result.ok) {
      const latencyMs = Date.now() - req.startedAt;
      logInfo("command_executed", {
        requestId,
        intent: result.intent,
        system: result.system,
        app: result.app,
        latencyMs
      });

      res.status(200).json({
        ok: true,
        requestId,
        result: {
          intent: result.intent,
          system: result.system,
          app: result.app,
          command: result.command
        }
      });
      return;
    }

    const statusCode = toHttpStatus(result.error);
    const payload = {
      ok: false,
      error: result.error,
      requestId
    };

    if (isServerError(result.error)) {
      logError("command_failed", { requestId, error: result.error, statusCode });
    } else {
      logWarn("command_rejected", { requestId, error: result.error, statusCode });
    }

    res.status(statusCode).json(payload);
  });

  app.use((error, req, res, _next) => {
    const requestId = req.requestId ?? randomUUID();
    let errorCode = "INTERNAL_ERROR";

    if (error?.type === "entity.too.large") {
      errorCode = "INPUT_TOO_LONG";
    } else if (error?.status === 415) {
      errorCode = "UNSUPPORTED_MEDIA_TYPE";
    } else if (error?.status >= 400 && error?.status < 500) {
      errorCode = "INVALID_REQUEST_BODY";
    }

    const payload = {
      ok: false,
      error: errorCode,
      requestId
    };

    if (isServerError(errorCode)) {
      logError("request_internal_error", { requestId, error: errorCode });
    } else {
      logWarn("request_parse_error", { requestId, error: errorCode });
    }

    res.status(toHttpStatus(payload.error)).json(payload);
  });

  return app;
}

function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT ?? 9876);

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    logError("api_start_failed", { error: "INVALID_PORT" });
    process.exitCode = 1;
    return;
  }

  const server = app.listen(port, HOST, () => {
    const logger = getLoggerConfig();
    logInfo("api_started", {
      host: HOST,
      port: server.address().port,
      logLevel: logger.level,
      logToConsole: logger.toConsole,
      logToFile: logger.toFile,
      logFilePath: logger.toFile ? logger.filePath : null
    });
  });
  server.on("error", (error) => {
    logError("api_start_failed", { host: HOST, port, error: error.code });
    process.exitCode = 1;
  });
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  startServer();
}

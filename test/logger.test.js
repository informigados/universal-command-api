import fs from "fs";
import os from "os";
import path from "path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  configureLogger,
  getLoggerConfig,
  logError,
  logInfo
} from "../core/logger.js";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "uca-logger-test-"));
}

test("logger should filter by level and rotate files", { concurrency: false }, () => {
  const tempDir = makeTempDir();
  const filePath = path.join(tempDir, "uca.log");

  configureLogger({
    level: "error",
    pretty: false,
    toConsole: false,
    toFile: true,
    filePath,
    maxBytes: 1024,
    maxFiles: 2,
    serviceName: "uca-test"
  });

  logInfo("should_not_be_logged", { test: true });
  logError("should_be_logged", { code: "X1" });

  const firstContent = fs.readFileSync(filePath, "utf8");
  assert.equal(firstContent.includes("should_not_be_logged"), false);
  assert.equal(firstContent.includes("should_be_logged"), true);

  configureLogger({
    level: "info",
    pretty: false,
    toConsole: false,
    toFile: true,
    filePath,
    maxBytes: 180,
    maxFiles: 2,
    serviceName: "uca-test"
  });

  for (let index = 0; index < 30; index += 1) {
    logInfo("rotate_probe", {
      index,
      payload: "x".repeat(30)
    });
  }

  const rotatedOne = `${filePath}.1`;
  assert.equal(fs.existsSync(filePath), true);
  assert.equal(fs.existsSync(rotatedOne), true);

  const config = getLoggerConfig();
  assert.equal(config.level, "info");
  assert.equal(config.toFile, true);
  assert.equal(config.toConsole, false);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

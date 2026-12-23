import { execFile, spawn } from "node:child_process";
import { EXECUTION_TIMEOUT_MS } from "../core/securityPolicy.js";

export function launchApp(file, args, { run, command, timeoutMs }, waitForExit = false) {
  if (run) {
    return run(command, { timeoutMs });
  }

  const timeout = timeoutMs ?? EXECUTION_TIMEOUT_MS;
  if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2147483647) {
    throw new RangeError("Invalid execution timeout");
  }

  if (waitForExit) {
    return new Promise((resolve, reject) => {
      execFile(file, args, { timeout }, (error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }

  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true
    });
    const timer = setTimeout(() => {
      reject(new Error("Application launch timed out"));
      child.kill();
    }, timeout);

    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("spawn", () => {
      clearTimeout(timer);
      child.unref();
      resolve();
    });
  });
}

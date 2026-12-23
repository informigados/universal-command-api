import { win32 } from "node:path";
import { launchApp } from "./launch.js";

export function execute({ file, args }, options) {
  const executable = win32.join(process.env.SystemRoot ?? "C:\\Windows", "System32", file);
  return launchApp(executable, args, options);
}

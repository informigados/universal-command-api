import { posix } from "node:path";
import { launchApp } from "./launch.js";

export function execute({ file, args }, options) {
  return launchApp(posix.join("/usr/bin", file), args, options, true);
}

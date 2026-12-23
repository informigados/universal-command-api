import { launchApp } from "./launch.js";

export function execute({ file, args }, options) {
  return launchApp(file, args, options);
}

import { lstat, opendir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { validateDirectoryParam, validateSearchParam } from "./securityPolicy.js";

const MAX_DIRECTORY_ENTRIES = 200;
const MAX_SEARCH_ENTRIES = 5000;
const MAX_SEARCH_MATCHES = 100;
const DIRECTORY_ERRORS = {
  ENOENT: "DIRECTORY_NOT_FOUND",
  ENOTDIR: "NOT_A_DIRECTORY",
  EACCES: "DIRECTORY_ACCESS_DENIED",
  EPERM: "DIRECTORY_ACCESS_DENIED",
  ELOOP: "PATH_NOT_ALLOWED"
};

function entryType(entry) {
  if (entry.isSymbolicLink()) return "symlink";
  if (entry.isDirectory()) return "directory";
  if (entry.isFile()) return "file";
  return "other";
}

async function resolveWorkspaceRoot(workspaceRoot) {
  if (workspaceRoot === undefined || workspaceRoot === "") {
    return { ok: false, error: "COMMAND_DISABLED" };
  }

  if (typeof workspaceRoot !== "string" || !path.isAbsolute(workspaceRoot) ||
      (process.platform === "win32" && /^[\\/]$/.test(path.parse(workspaceRoot).root))) {
    return { ok: false, error: "INVALID_WORKSPACE_ROOT" };
  }

  try {
    const root = await realpath(workspaceRoot);
    if (!(await stat(root)).isDirectory()) {
      return { ok: false, error: "INVALID_WORKSPACE_ROOT" };
    }
    return { ok: true, root };
  } catch {
    return { ok: false, error: "INVALID_WORKSPACE_ROOT" };
  }
}

function isWithinRoot(root, target) {
  const relative = path.relative(root, target);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`);
}

export async function listDirectory(relativePath, workspaceRoot, system) {
  if (!validateDirectoryParam(relativePath)) {
    return { ok: false, error: "INVALID_PARAMS" };
  }

  const workspace = await resolveWorkspaceRoot(workspaceRoot);
  if (!workspace.ok) return workspace;
  const { root } = workspace;

  const parts = relativePath === "." ? [] : relativePath.split(/[\\/]/);
  try {
    let target = root;
    for (const part of parts) {
      target = path.join(target, part);
      const info = await lstat(target);
      if (info.isSymbolicLink()) {
        return { ok: false, error: "PATH_NOT_ALLOWED" };
      }
      if (!info.isDirectory()) {
        return { ok: false, error: "NOT_A_DIRECTORY" };
      }
    }

    const canonicalTarget = await realpath(target);
    if (!isWithinRoot(root, canonicalTarget)) {
      return { ok: false, error: "PATH_NOT_ALLOWED" };
    }

    const directory = await opendir(canonicalTarget);
    const entries = [];
    for await (const entry of directory) {
      if (entries.length >= MAX_DIRECTORY_ENTRIES) {
        return { ok: false, error: "DIRECTORY_TOO_LARGE" };
      }
      entries.push({ name: entry.name, type: entryType(entry) });
    }

    entries.sort((a, b) => {
      if (a.name === b.name) return 0;
      return a.name < b.name ? -1 : 1;
    });
    return {
      ok: true,
      intent: "list_directory",
      system,
      path: parts.join("/") || ".",
      entries
    };
  } catch (error) {
    return { ok: false, error: DIRECTORY_ERRORS[error.code] ?? "EXECUTION_FAILED" };
  }
}

export async function searchFile(name, workspaceRoot, system) {
  if (!validateSearchParam(name)) {
    return { ok: false, error: "INVALID_PARAMS" };
  }

  const workspace = await resolveWorkspaceRoot(workspaceRoot);
  if (!workspace.ok) return workspace;
  const { root } = workspace;
  const query = name.trim().normalize("NFC").toLowerCase();
  const pending = [root];
  const visited = new Set();
  const matches = [];
  let scanned = 0;
  let truncated = false;

  try {
    while (pending.length > 0 && !truncated) {
      const candidate = pending.pop();
      if (!(await lstat(candidate)).isDirectory()) continue;
      const directoryPath = await realpath(candidate);
      if (!isWithinRoot(root, directoryPath) || visited.has(directoryPath)) continue;
      visited.add(directoryPath);

      const directory = await opendir(directoryPath);
      for await (const entry of directory) {
        if (scanned === MAX_SEARCH_ENTRIES) {
          truncated = true;
          break;
        }
        scanned += 1;
        const entryPath = path.join(directoryPath, entry.name);
        if (entry.isDirectory()) {
          pending.push(entryPath);
        } else if (entry.isFile() && entry.name.normalize("NFC").toLowerCase().includes(query)) {
          if (matches.length === MAX_SEARCH_MATCHES) {
            truncated = true;
            break;
          }
          matches.push(path.relative(root, entryPath).split(path.sep).join("/"));
        }
      }
    }
  } catch (error) {
    return { ok: false, error: DIRECTORY_ERRORS[error.code] ?? "EXECUTION_FAILED" };
  }

  return { ok: true, intent: "search_file", system, query: name.trim(), matches: matches.sort(), truncated };
}

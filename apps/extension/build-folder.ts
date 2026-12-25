import { execFileSync } from "node:child_process";
import path from "node:path";

/**
 * Where the build for production goes: one folder of the main checkout,
 * whatever worktree it is made in. A browser gives an Extension it loads from
 * a folder an ID by the folder's path, and `EXTENSION_IDS` goes by that ID.
 * Null outside a Git checkout.
 */
export function sharedBuildFolder(): string | null {
  try {
    const git = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
      cwd: import.meta.dirname,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return path.join(path.dirname(git), ".output", "extension");
  } catch {
    return null;
  }
}

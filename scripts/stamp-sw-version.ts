/**
 * Writes the Next.js build id into sw.js of the export (runs after `next build`, see
 * package.json), in every folder scripts/export-dirs.ts lists.
 *
 * The browser installs a new service worker only when sw.js changes. Without a per-build
 * value the file stays the same across deploys, its "activate" cleanup never runs, and the
 * static cache keeps the files of every old deploy (QA P2-7).
 */
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { exportDirs, replaceFile } from "./export-dirs";

const PLACEHOLDER = "__SW_VERSION__";

export function stampServiceWorker(source: string, version: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(version)) {
    throw new Error(`Invalid service worker version: ${JSON.stringify(version)}`);
  }
  if (!source.includes(`"${PLACEHOLDER}"`)) {
    throw new Error(`sw.js has no "${PLACEHOLDER}" placeholder; it would not change between deploys.`);
  }
  return source.replace(`"${PLACEHOLDER}"`, `"${version}"`);
}

/** Stamps sw.js in each folder and returns the stamped files. */
export function stampExportDirs(dirs: string[], buildId: string): string[] {
  return dirs.map((dir) => {
    const swPath = path.join(dir, "sw.js");
    replaceFile(swPath, stampServiceWorker(fs.readFileSync(swPath, "utf8"), buildId));
    return swPath;
  });
}

function main() {
  const root = process.cwd();
  const buildId = fs.readFileSync(path.join(root, ".next", "BUILD_ID"), "utf8").trim();
  for (const swPath of stampExportDirs(exportDirs(root), buildId)) {
    console.log(`Stamped ${path.relative(root, swPath)} with version ${buildId}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

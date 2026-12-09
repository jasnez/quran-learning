/**
 * The folders that hold the static export once `next build` has finished.
 *
 * Next writes the export to out/. On Vercel the build runs with the Next.js adapter
 * (NEXT_ADAPTER_PATH): still inside `next build`, it puts every file of out/ into
 * .next/output/static, and Vercel deploys that folder. Until 2026-12 the adapter copied the
 * files, so a step after `next build` that changed only out/ never reached the deployment;
 * since then it hard-links them, so a file written in place changes under both names and a
 * deleted file stays under the other. The post-build scripts therefore work on every folder
 * listed here and write with replaceFile, which gives the same result either way.
 */
import fs from "fs";
import path from "path";

export function exportDirs(root: string, env: NodeJS.ProcessEnv = process.env): string[] {
  const outDir = path.join(root, "out");
  if (!fs.existsSync(outDir)) {
    throw new Error(`${outDir} does not exist; run next build (output: "export") first.`);
  }
  // `next build` empties .next when it starts, so this folder is from the current build.
  const adapterDir = path.join(root, ".next", "output", "static");
  if (fs.existsSync(adapterDir)) return [outDir, adapterDir];
  if (env.NEXT_ADAPTER_PATH) {
    throw new Error(
      `The build ran with a Next.js adapter (${env.NEXT_ADAPTER_PATH}), but ${adapterDir} does not exist. ` +
        "The deployment is built from the adapter's output, so the post-build steps would not reach it. " +
        "Find where the adapter writes the export now and update scripts/export-dirs.ts.",
    );
  }
  return [outDir];
}

/**
 * Writes `content` to `file` as a new file, so that another name of a hard-linked file keeps
 * its content and each export folder is processed on its own.
 */
export function replaceFile(file: string, content: string): void {
  const temporary = `${file}.replace-tmp`;
  fs.writeFileSync(temporary, content);
  fs.renameSync(temporary, file);
}

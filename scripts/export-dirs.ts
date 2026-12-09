/**
 * The folders that hold the static export once `next build` has finished.
 *
 * Next writes the export to out/. On Vercel the build runs with the Next.js adapter
 * (NEXT_ADAPTER_PATH): still inside `next build`, it copies out/ to .next/output/static, and
 * Vercel deploys that copy. A step that runs after `next build` and changes only out/ never
 * reaches the deployment, so the post-build scripts work on every folder listed here.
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

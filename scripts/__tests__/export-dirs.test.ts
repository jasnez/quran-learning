import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { exportDirs } from "../export-dirs";

let root: string;

const mkdir = (rel: string) => fs.mkdirSync(path.join(root, rel), { recursive: true });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "export-dirs-"));
  mkdir("out");
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe("exportDirs", () => {
  it("is only out/ for a build without an adapter (local, CI)", () => {
    expect(exportDirs(root, {})).toEqual([path.join(root, "out")]);
  });

  it("includes the adapter's copy, which is what Vercel deploys", () => {
    mkdir(".next/output/static");

    expect(exportDirs(root, { NEXT_ADAPTER_PATH: "/vercel/adapter/index.js" })).toEqual([
      path.join(root, "out"),
      path.join(root, ".next", "output", "static"),
    ]);
  });

  it("includes the adapter's copy even when the adapter was not set through the environment", () => {
    mkdir(".next/output/static");

    expect(exportDirs(root, {})).toContain(path.join(root, ".next", "output", "static"));
  });

  it("fails when an adapter ran but its copy is not where expected, so the deployment cannot silently miss the post-build steps", () => {
    expect(() => exportDirs(root, { NEXT_ADAPTER_PATH: "/vercel/adapter/index.js" })).toThrow(/\.next[\\/]output[\\/]static/);
  });

  it("fails when next build wrote no out/", () => {
    fs.rmSync(path.join(root, "out"), { recursive: true });

    expect(() => exportDirs(root, {})).toThrow(/out/);
  });
});

import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { stampExportDirs, stampServiceWorker } from "../stamp-sw-version";

describe("stampServiceWorker", () => {
  it("replaces the version placeholder with the build id", () => {
    const source = 'const SW_VERSION = "__SW_VERSION__";\nconst X = 1;';
    expect(stampServiceWorker(source, "abc123")).toBe('const SW_VERSION = "abc123";\nconst X = 1;');
  });

  it("fails when the placeholder is missing, so a deploy cannot ship an unversioned worker", () => {
    expect(() => stampServiceWorker('const SW_VERSION = "old";', "abc123")).toThrow(/__SW_VERSION__/);
  });

  it("fails on an empty or unsafe build id", () => {
    expect(() => stampServiceWorker('"__SW_VERSION__"', "")).toThrow();
    expect(() => stampServiceWorker('"__SW_VERSION__"', 'a"; evil()')).toThrow();
  });
});

describe("stampExportDirs", () => {
  const SOURCE = 'const SW_VERSION = "__SW_VERSION__";';
  const STAMPED = 'const SW_VERSION = "abc123";';
  let root: string;
  let exported: string;
  let deployed: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "stamp-sw-"));
    exported = path.join(root, "out");
    deployed = path.join(root, ".next", "output", "static");
    fs.mkdirSync(exported, { recursive: true });
    fs.mkdirSync(deployed, { recursive: true });
    fs.writeFileSync(path.join(exported, "sw.js"), SOURCE);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  const read = (dir: string) => fs.readFileSync(path.join(dir, "sw.js"), "utf8");

  it("stamps sw.js in every folder when the adapter copied it from out/", () => {
    fs.copyFileSync(path.join(exported, "sw.js"), path.join(deployed, "sw.js"));

    stampExportDirs([exported, deployed], "abc123");

    expect(read(exported)).toBe(STAMPED);
    expect(read(deployed)).toBe(STAMPED);
  });

  it("stamps sw.js in every folder when the adapter hard-linked it from out/ (Vercel since 2026-12)", () => {
    fs.linkSync(path.join(exported, "sw.js"), path.join(deployed, "sw.js"));

    stampExportDirs([exported, deployed], "abc123");

    expect(read(exported)).toBe(STAMPED);
    expect(read(deployed)).toBe(STAMPED);
  });

  it("fails when a folder's sw.js has no placeholder", () => {
    fs.writeFileSync(path.join(deployed, "sw.js"), 'const SW_VERSION = "old";');

    expect(() => stampExportDirs([exported, deployed], "abc123")).toThrow(/__SW_VERSION__/);
  });
});

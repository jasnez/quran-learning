import fs from "fs";
import http from "http";
import os from "os";
import path from "path";
import type { AddressInfo } from "net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createExportServer,
  headersFor,
  nestedSegmentPath,
  readHeaderRules,
  resolveExportFile,
  type HeaderRule,
} from "../serve-export";

let out: string;

function write(rel: string, content: string) {
  const file = path.join(out, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

const resolved = (pathname: string) => {
  const file = resolveExportFile(out, pathname);
  return file === null ? null : path.relative(out, file).split(path.sep).join("/");
};

beforeEach(() => {
  out = fs.mkdtempSync(path.join(os.tmpdir(), "serve-export-"));
});

afterEach(() => {
  fs.rmSync(out, { recursive: true, force: true });
});

describe("resolveExportFile", () => {
  beforeEach(() => {
    write("index.html", "home");
    write("404.html", "not found");
    write("surahs.html", "surahs");
    write("surah/1.html", "surah 1");
    write("surah/1.txt", "rsc");
    write("data/search-index.json", "{}");
    write("_next/static/chunks/app.js", "js");
  });

  it("serves index.html for the root", () => {
    expect(resolved("/")).toBe("index.html");
  });

  it("serves a file by its exact path", () => {
    expect(resolved("/data/search-index.json")).toBe("data/search-index.json");
    expect(resolved("/surah/1.txt")).toBe("surah/1.txt");
    expect(resolved("/_next/static/chunks/app.js")).toBe("_next/static/chunks/app.js");
  });

  it("serves <path>.html for a clean URL, with or without a trailing slash", () => {
    expect(resolved("/surahs")).toBe("surahs.html");
    expect(resolved("/surah/1")).toBe("surah/1.html");
    expect(resolved("/surah/1/")).toBe("surah/1.html");
  });

  it("returns null for an unknown path, a folder and a malformed URL", () => {
    expect(resolved("/surah/115")).toBeNull();
    expect(resolved("/surah")).toBeNull();
    expect(resolved("/%E0%A4%A")).toBeNull();
    expect(resolved("/%00")).toBeNull();
  });

  it("serves nothing outside the export folder", () => {
    fs.writeFileSync(path.join(path.dirname(out), "serve-export-secret.txt"), "secret");
    try {
      expect(resolved("/../serve-export-secret.txt")).toBeNull();
      expect(resolved("/%2e%2e/serve-export-secret.txt")).toBeNull();
      expect(resolved("/surah/..%2f..%2fserve-export-secret.txt")).toBeNull();
    } finally {
      fs.rmSync(path.join(path.dirname(out), "serve-export-secret.txt"));
    }
  });

  it("finds the nested segment file of a Windows build under its flat name", () => {
    write("surah/55/__next._tree.txt", "tree");
    write("surah/55/__next.surah/$d$surahId/__PAGE__.txt", "page segment");
    expect(resolved("/surah/55/__next._tree.txt")).toBe("surah/55/__next._tree.txt");
    expect(resolved("/surah/55/__next.surah.$d$surahId.__PAGE__.txt")).toBe(
      "surah/55/__next.surah/$d$surahId/__PAGE__.txt",
    );
  });

  it("prefers the flat segment file of a Linux build when it exists", () => {
    write("surahs/__next.surahs.__PAGE__.txt", "flat");
    write("surahs/__next.surahs/__PAGE__.txt", "nested");
    expect(resolved("/surahs/__next.surahs.__PAGE__.txt")).toBe("surahs/__next.surahs.__PAGE__.txt");
  });
});

describe("nestedSegmentPath", () => {
  it("keeps the first segment in the folder name and nests the rest", () => {
    expect(nestedSegmentPath("surahs/__next.surahs.__PAGE__.txt")).toBe("surahs/__next.surahs/__PAGE__.txt");
    expect(nestedSegmentPath("learn/1/__next.learn.$d$surahId.__PAGE__.txt")).toBe(
      "learn/1/__next.learn/$d$surahId/__PAGE__.txt",
    );
  });

  it("returns null for files that a Windows build also writes flat, and for other files", () => {
    expect(nestedSegmentPath("surah/1/__next._tree.txt")).toBeNull();
    expect(nestedSegmentPath("__next.__PAGE__.txt")).toBeNull();
    expect(nestedSegmentPath("surah/1.txt")).toBeNull();
    expect(nestedSegmentPath("data/words/001.json")).toBeNull();
  });
});

describe("header rules", () => {
  const rules: HeaderRule[] = [
    { source: "/(.*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
    { source: "/data/(.*)", headers: [{ key: "X-Data", value: "1" }] },
  ];

  it("applies every rule whose source matches the whole path", () => {
    expect(headersFor(rules, "/surah/1")).toEqual({ "X-Frame-Options": "DENY" });
    expect(headersFor(rules, "/data/search-index.json")).toEqual({ "X-Frame-Options": "DENY", "X-Data": "1" });
    expect(headersFor(rules, "/x/data/a")).toEqual({ "X-Frame-Options": "DENY" });
  });

  it("reads the rules of this project's vercel.json, the CSP among them", () => {
    const projectRules = readHeaderRules(path.join(__dirname, "..", "..", "vercel.json"));
    expect(headersFor(projectRules, "/surah/1")["Content-Security-Policy"]).toContain("default-src 'self'");
  });

  it("fails on a source with a named parameter, which it cannot match", () => {
    const file = path.join(out, "vercel.json");
    fs.writeFileSync(file, JSON.stringify({ headers: [{ source: "/:path*", headers: [] }] }));
    expect(() => readHeaderRules(file)).toThrow(/named parameter/);
  });
});

describe("createExportServer", () => {
  let server: http.Server | undefined;

  afterEach(async () => {
    if (server) {
      // fetch keeps its connection alive, and close() alone waits about 3 s for it.
      server.closeAllConnections();
      await new Promise((done) => server!.close(done));
    }
    server = undefined;
  });

  async function start(): Promise<string> {
    server = createExportServer(out, [{ source: "/(.*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] }]);
    await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it("fails without an export, naming the build command", () => {
    expect(() => createExportServer(out, [])).toThrow(/npm run build/);
  });

  it("answers a known path with the file, its type and the configured headers", async () => {
    write("404.html", "not found");
    write("surah/1.html", "<h1>El-Fatiha</h1>");
    const response = await fetch(`${await start()}/surah/1?ayah=3`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(await response.text()).toBe("<h1>El-Fatiha</h1>");
  });

  it("answers an unknown path with 404.html and status 404", async () => {
    write("404.html", "Ova stranica ne postoji");
    const response = await fetch(`${await start()}/surah/115`);
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await response.text()).toBe("Ova stranica ne postoji");
  });

  it("rejects methods other than GET and HEAD", async () => {
    write("404.html", "not found");
    const response = await fetch(`${await start()}/`, { method: "POST" });
    expect(response.status).toBe(405);
  });
});

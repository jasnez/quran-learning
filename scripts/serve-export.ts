/**
 * Serves the static export (out/) the way Vercel serves it, for the Playwright e2e suite
 * (see playwright.config.ts): `tsx scripts/serve-export.ts <port>`, after `npm run build`.
 *
 * - Clean URLs: /surah/1 is out/surah/1.html.
 * - An unknown path gets out/404.html with status 404.
 * - The response headers of vercel.json (the CSP among them), so a test also meets a CSP violation.
 *
 * Only Node built-ins: the suite must not need a dependency to serve files.
 */
import fs from "fs";
import http from "http";
import path from "path";
import { pathToFileURL } from "url";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  // The router of an `output: "export"` build accepts its RSC payloads (*.txt) as text/plain.
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
};

export interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

/**
 * A Windows `next build` nests the segment prefetch files (`__next.surah/$d$surahId/__PAGE__.txt`);
 * a Linux build, so also Vercel, writes them flat (`__next.surah.$d$surahId.__PAGE__.txt`), and the
 * router asks for the flat name. Returns the nested path for a flat name, null for any other path.
 */
export function nestedSegmentPath(relativePath: string): string | null {
  const dir = path.posix.dirname(relativePath);
  const name = path.posix.basename(relativePath);
  if (!name.startsWith("__next.") || !name.endsWith(".txt")) return null;
  const [prefix, first, ...rest] = name.slice(0, -".txt".length).split(".");
  if (rest.length === 0) return null;
  return path.posix.join(dir, `${prefix}.${first}`, `${rest.join("/")}.txt`);
}

/** The file in outDir that answers a URL path, or null when the path is unknown (404). */
export function resolveExportFile(outDir: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (err) {
    if (err instanceof URIError) return null;
    throw err;
  }
  // fs throws on a NUL byte in a path (/%00); such a URL is simply unknown.
  if (decoded.includes("\0")) return null;
  const relative = decoded.replace(/^\/+/, "").replace(/\/+$/, "");
  const candidates = relative === "" ? ["index.html"] : [relative, `${relative}.html`, `${relative}/index.html`];
  const nested = nestedSegmentPath(relative);
  if (nested) candidates.push(nested);

  const root = path.resolve(outDir);
  for (const candidate of candidates) {
    const file = path.resolve(root, candidate);
    // Nothing outside out/ is served (/../package.json).
    if (!file.startsWith(root + path.sep)) continue;
    if (fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return file;
  }
  return null;
}

/**
 * The `headers` rules of vercel.json. A `source` is used as a regular expression, which is right for
 * the patterns this project has (`/(.*)`); a named parameter (`/:path*`) would need path-to-regexp
 * and would silently match nothing here, so it fails instead.
 */
export function readHeaderRules(vercelJsonPath: string): HeaderRule[] {
  const config = JSON.parse(fs.readFileSync(vercelJsonPath, "utf8")) as { headers?: HeaderRule[] };
  const rules = config.headers ?? [];
  for (const rule of rules) {
    if (rule.source.includes(":")) {
      throw new Error(
        `vercel.json header source ${JSON.stringify(rule.source)} uses a named parameter; ` +
          `scripts/serve-export.ts reads sources as regular expressions only.`,
      );
    }
  }
  return rules;
}

export function headersFor(rules: HeaderRule[], pathname: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const rule of rules) {
    if (!new RegExp(`^${rule.source}$`).test(pathname)) continue;
    for (const header of rule.headers) headers[header.key] = header.value;
  }
  return headers;
}

/** As on Vercel: hashed build files are immutable, everything else is revalidated. */
function cacheControlFor(pathname: string): string {
  return pathname.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate";
}

export function createExportServer(outDir: string, rules: HeaderRule[]): http.Server {
  const notFoundPage = path.join(outDir, "404.html");
  if (!fs.existsSync(notFoundPage)) {
    throw new Error(`${notFoundPage} does not exist. Run \`npm run build\` first: it writes the export to out/.`);
  }

  return http.createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const found = resolveExportFile(outDir, pathname);
    const file = found ?? notFoundPage;
    if (!found) console.log(`404 ${pathname}`);
    res.writeHead(found ? 200 : 404, {
      "Content-Type": CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
      "Content-Length": fs.statSync(file).size,
      "Cache-Control": cacheControlFor(pathname),
      ...headersFor(rules, pathname),
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(file)
      .on("error", (err) => {
        console.error(`[serve-export] could not read ${file}:`, err);
        res.destroy(err);
      })
      .pipe(res);
  });
}

function main() {
  const port = Number(process.argv[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Usage: tsx scripts/serve-export.ts <port>. Got ${JSON.stringify(process.argv[2])}.`);
  }
  const root = process.cwd();
  const outDir = path.join(root, "out");
  const server = createExportServer(outDir, readHeaderRules(path.join(root, "vercel.json")));
  server.listen(port, () => console.log(`[serve-export] Serving ${outDir} on http://localhost:${port}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

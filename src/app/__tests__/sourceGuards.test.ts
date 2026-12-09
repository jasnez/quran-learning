/**
 * Guards over the whole of src (Phase 4, Task 24). Each one closes a door that a rebuilt screen
 * could reopen: local copies of icons, and pages that add a second padding around themselves.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : sourceFiles(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const relative = (file: string) => path.relative(SRC, file).split(path.sep).join("/");
const files = sourceFiles(SRC).map((file) => ({ name: relative(file), text: readFileSync(file, "utf-8") }));

describe("icons", () => {
  // Lucide at stroke 1.75 everywhere, plus the few filled shapes in ui/icons.tsx (D2). A local
  // `function PlayIcon()` was how ten files came to draw the same icon ten ways.
  it("are not drawn by local functions: only ui/icons.tsx defines an *Icon component", () => {
    const local = files
      .filter((f) => f.name.endsWith(".tsx") && f.name !== "components/ui/icons.tsx")
      .flatMap((f) => [...f.text.matchAll(/function\s+(\w+Icon)\s*\(/g)].map((m) => `${f.name}: ${m[1]}`));
    expect(local).toEqual([]);
  });
});

describe("page padding", () => {
  // The shell's <main> gives every page its side and top padding (AppShell). A page that adds
  // its own gets the gap twice; that was part of why the reader started so low.
  const OUTER = /\b(?:py|pt|pb)-(?:6|8|10|12|16|20|24)\b/;

  /** Private folders (_test) and the error and not-found boundaries are not pages of the app's flow. */
  const pages = files.filter(
    (f) => /^app\/(?!_)(?:[^_][^/]*\/)*page\.tsx$/.test(f.name) || f.name === "components/bookmarks/BookmarksContent.tsx",
  );

  it("finds the pages to check", () => {
    expect(pages.length).toBeGreaterThan(15);
    expect(pages.map((p) => p.name)).toContain("app/page.tsx");
  });

  it("is not added a second time by a page: no outer px-4 with vertical padding", () => {
    const hits = pages.flatMap((f) =>
      [...f.text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)]
        .map((m) => m[1] ?? m[2] ?? "")
        // A bar that bleeds to the edges (-mx-4 px-4) is not page padding.
        .filter((cls) => /(?:^|\s)px-4(?:\s|$)/.test(cls) && OUTER.test(cls) && !/-mx-/.test(cls))
        .map((cls) => `${f.name}: ${cls.slice(0, 80)}`),
    );
    expect(hits).toEqual([]);
  });

  it("no page asks for a whole screen of height around its content", () => {
    const hits = pages.filter((f) => /\bmin-h-screen\b/.test(f.text)).map((f) => f.name);
    expect(hits).toEqual([]);
  });
});

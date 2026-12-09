/**
 * Finds the Next.js static files that a page, script or stylesheet refers to. Pages refer
 * to them as "/_next/static/...", the Turbopack runtime as "static/chunks/...", and
 * stylesheets as "url(../media/...)", relative to the stylesheet (pass its path as `from`).
 *
 * The files are in /_next/static/{chunks,media}/ in a local build and in
 * /_next/static/immutable/{chunks,media}/ on Vercel, whose Next.js adapter turns on
 * immutable assets.
 *
 * public/sw.js has a copy of this function (it cannot import modules); a test checks
 * that both return the same result.
 */
const STATIC_REF =
  /(?:\/_next\/)?static\/((?:immutable\/)?(?:chunks|media))\/([A-Za-z0-9._~-]+)|\.\.\/media\/([A-Za-z0-9._~-]+)/g;

export function extractStaticRefs(text: string, from = ""): string[] {
  const relativeMediaDir = from.startsWith("/_next/static/immutable/") ? "immutable/media" : "media";
  const refs = new Set<string>();
  for (const m of text.matchAll(STATIC_REF)) {
    refs.add(m[3] ? `/_next/static/${relativeMediaDir}/${m[3]}` : `/_next/static/${m[1]}/${m[2]}`);
  }
  return [...refs];
}

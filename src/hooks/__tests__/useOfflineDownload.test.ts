/**
 * @vitest-environment jsdom
 *
 * The offline download fetches every /surah/N page through the service worker, which
 * stores it in Cache Storage. "Done" may only be reported when every page (and the
 * static files those pages need) is really in the cache: QA P2-7 found that network
 * errors, HTTP errors and an uncontrolled page were all reported as success.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useOfflineDownload, TOTAL_SURAHS } from "../useOfflineDownload";

type EnvOptions = {
  controlled?: boolean;
  networkErrors?: string[];
  httpErrors?: Record<string, number>;
  notSaved?: string[];
  preCached?: string[];
  withCaches?: boolean;
  /** Response bodies by path, instead of the default page and script. */
  bodies?: Record<string, string>;
  pageHtml?: string;
};

const PAGE_HTML = '<html><head><script src="/_next/static/chunks/app.js"></script></head></html>';
const APP_JS = 'loadChunk("static/chunks/lazy.js")';

function pathOf(input: unknown): string {
  const raw = typeof input === "string" ? input : (input as { url: string }).url;
  return new URL(raw, window.location.href).pathname;
}

function bodyFor(path: string, opts: EnvOptions): string {
  if (opts.bodies && path in opts.bodies) return opts.bodies[path];
  if (path.startsWith("/surah/")) return opts.pageHtml ?? PAGE_HTML;
  if (path === "/_next/static/chunks/app.js") return APP_JS;
  return "";
}

function installEnv(opts: EnvOptions = {}) {
  const env = {
    networkErrors: new Set(opts.networkErrors ?? []),
    httpErrors: { ...(opts.httpErrors ?? {}) },
    notSaved: new Set(opts.notSaved ?? []),
    stored: new Set(opts.preCached ?? []),
  };
  const controllerListeners = new Set<() => void>();
  const sw = {
    controller: (opts.controlled ?? true) ? ({} as object) : null,
    ready: Promise.resolve({}),
    addEventListener: vi.fn((type: string, fn: () => void) => {
      if (type === "controllerchange") controllerListeners.add(fn);
    }),
    removeEventListener: vi.fn((type: string, fn: () => void) => {
      if (type === "controllerchange") controllerListeners.delete(fn);
    }),
  };
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: sw });

  const fetchMock = vi.fn(async (input: unknown) => {
    const path = pathOf(input);
    if (env.networkErrors.has(path)) throw new TypeError("Failed to fetch");
    const status = env.httpErrors[path];
    if (status) return new Response("error", { status });
    // A controlling service worker stores the response; without one nothing is cached.
    if (sw.controller && !env.notSaved.has(path)) env.stored.add(path);
    return new Response(bodyFor(path, opts), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);

  if (opts.withCaches ?? true) {
    Object.defineProperty(window, "caches", {
      configurable: true,
      value: {
        match: vi.fn(async (input: unknown) => {
          const path = pathOf(input);
          return env.stored.has(path) ? new Response(bodyFor(path, opts)) : undefined;
        }),
      },
    });
  } else {
    Reflect.deleteProperty(window, "caches");
  }

  const takeControl = () => {
    sw.controller = {};
    controllerListeners.forEach((fn) => fn());
  };
  const surahFetches = () => fetchMock.mock.calls.map((c) => pathOf(c[0])).filter((p) => p.startsWith("/surah/"));
  return { env, fetchMock, takeControl, surahFetches };
}

const allSurahPaths = Array.from({ length: TOTAL_SURAHS }, (_, i) => `/surah/${i + 1}`);
/** What PAGE_HTML needs: the script, and the chunk that script loads. */
const APP_JS_PATH = "/_next/static/chunks/app.js";
const LAZY_JS_PATH = "/_next/static/chunks/lazy.js";

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderReady(options?: Parameters<typeof useOfflineDownload>[0]) {
  const hook = renderHook(() => useOfflineDownload(options));
  await waitFor(() => expect(hook.result.current.status).not.toBe("checking"));
  return hook;
}

async function startAndFinish(result: { current: ReturnType<typeof useOfflineDownload> }) {
  await act(async () => {
    await result.current.start();
  });
}

describe("useOfflineDownload", () => {
  it("reports done only after every surah page and the files it needs are in the cache", async () => {
    const { fetchMock } = installEnv();
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.status).toBe("done");
    expect(result.current.availableCount).toBe(TOTAL_SURAHS);
    expect(result.current.failures).toEqual([]);
    const fetched = fetchMock.mock.calls.map((c) => pathOf(c[0]));
    expect(fetched).toContain("/_next/static/chunks/app.js");
    // A chunk loaded lazily by another chunk is needed offline too.
    expect(fetched).toContain("/_next/static/chunks/lazy.js");
  });

  it("saves the files of a Vercel build, which are under /_next/static/immutable/", async () => {
    const { fetchMock } = installEnv({
      pageHtml:
        '<html><head><link rel="stylesheet" href="/_next/static/immutable/chunks/site.css">' +
        '<script src="/_next/static/immutable/chunks/app.js"></script></head></html>',
      bodies: {
        "/_next/static/immutable/chunks/app.js": 'loadChunk("static/immutable/chunks/lazy.js")',
        "/_next/static/immutable/chunks/site.css": "@font-face{src:url(../media/font.woff2)}",
      },
    });
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.status).toBe("done");
    const fetched = fetchMock.mock.calls.map((c) => pathOf(c[0]));
    expect(fetched).toContain("/_next/static/immutable/chunks/app.js");
    expect(fetched).toContain("/_next/static/immutable/chunks/lazy.js");
    expect(fetched).toContain("/_next/static/immutable/chunks/site.css");
    // A font is next to the stylesheet's folder, not at the path of a local build.
    expect(fetched).toContain("/_next/static/immutable/media/font.woff2");
    expect(fetched).not.toContain("/_next/static/media/font.woff2");
  });

  it("reports the surahs that failed with a network error instead of done", async () => {
    installEnv({ networkErrors: ["/surah/5", "/surah/17", "/surah/44"] });
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("incomplete");
    expect(result.current.failures).toEqual([
      { surah: 5, reason: "network" },
      { surah: 17, reason: "network" },
      { surah: 44, reason: "network" },
    ]);
    expect(result.current.availableCount).toBe(TOTAL_SURAHS - 3);
  });

  it("counts HTTP 404 and 500 responses as failures", async () => {
    installEnv({ httpErrors: { "/surah/9": 500, "/surah/10": 404 } });
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.status).toBe("error");
    expect(result.current.failures).toEqual([
      { surah: 9, reason: "http", httpStatus: 500 },
      { surah: 10, reason: "http", httpStatus: 404 },
    ]);
  });

  it("counts a surah the service worker did not save as failed", async () => {
    installEnv({ notSaved: ["/surah/3"] });
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.status).toBe("error");
    expect(result.current.failures).toEqual([{ surah: 3, reason: "not-saved" }]);
  });

  it("reports a static file that could not be saved, and is not done", async () => {
    installEnv({ httpErrors: { "/_next/static/chunks/lazy.js": 404 } });
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("incomplete");
    expect(result.current.failures).toEqual([]);
    expect(result.current.failedAssetCount).toBe(1);
  });

  it("does not download, and says why, when the service worker never controls the page", async () => {
    const { surahFetches } = installEnv({ controlled: false });
    const { result } = await renderReady({ controllerTimeoutMs: 20 });
    await startAndFinish(result);

    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("not-controlled");
    expect(surahFetches()).toEqual([]);
  });

  it("waits for the service worker to take control, then downloads", async () => {
    const { takeControl } = installEnv({ controlled: false });
    const { result } = await renderReady({ controllerTimeoutMs: 5000 });

    let run: Promise<void> | undefined;
    act(() => {
      run = result.current.start();
    });
    await act(async () => {
      takeControl();
      await run;
    });

    expect(result.current.status).toBe("done");
    expect(result.current.availableCount).toBe(TOTAL_SURAHS);
  });

  it("knows after a reload that every surah, with the files it needs, is already saved", async () => {
    const { fetchMock } = installEnv({ preCached: [...allSurahPaths, APP_JS_PATH, LAZY_JS_PATH] });
    const { result } = await renderReady();

    expect(result.current.status).toBe("done");
    expect(result.current.availableCount).toBe(TOTAL_SURAHS);
    expect(result.current.failedAssetCount).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not done after a reload when the saved pages lack the files they need", async () => {
    // Deploys before 2026-12-09 saved the pages without any static file.
    const { fetchMock } = installEnv({ preCached: allSurahPaths });
    const { result } = await renderReady();

    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("incomplete");
    expect(result.current.failures).toEqual([]);
    expect(result.current.failedAssetCount).toBe(1);
    expect(result.current.availableCount).toBe(TOTAL_SURAHS);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not done after a reload when a file that a saved script loads is missing", async () => {
    installEnv({ preCached: [...allSurahPaths, APP_JS_PATH] });
    const { result } = await renderReady();

    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("incomplete");
    expect(result.current.failedAssetCount).toBe(1);
  });

  it("retry after such a check downloads the missing files and no page", async () => {
    const { fetchMock, surahFetches } = installEnv({ preCached: allSurahPaths });
    const { result } = await renderReady();
    expect(result.current.status).toBe("error");

    await act(async () => {
      await result.current.retry();
    });

    expect(surahFetches()).toEqual([]);
    expect(fetchMock.mock.calls.map((c) => pathOf(c[0]))).toEqual([APP_JS_PATH, LAZY_JS_PATH]);
    expect(result.current.status).toBe("done");
    expect(result.current.failedAssetCount).toBe(0);
  });

  it("counts files, not surahs, while it downloads files only", async () => {
    const { fetchMock } = installEnv({ preCached: allSurahPaths });
    const respond = fetchMock.getMockImplementation()!;
    let releaseLazy = () => {};
    const lazyHeld = new Promise<void>((resolve) => {
      releaseLazy = resolve;
    });
    fetchMock.mockImplementation(async (input: unknown) => {
      if (pathOf(input) === LAZY_JS_PATH) await lazyHeld;
      return respond(input);
    });
    const { result } = await renderReady();
    expect(result.current.status).toBe("error");

    let run: Promise<void> | undefined;
    act(() => {
      run = result.current.retry();
    });
    // The script is saved and named one more file, which is still on its way.
    await waitFor(() => expect(result.current.progress).toBe(1));
    expect(result.current.status).toBe("downloading");
    expect(result.current.progressUnit).toBe("files");
    expect(result.current.total).toBe(2);
    expect(result.current.progressPercent).toBe(50);

    await act(async () => {
      releaseLazy();
      await run;
    });
    expect(result.current.status).toBe("done");
    expect(result.current.progress).toBe(2);
    expect(result.current.total).toBe(2);
  });

  it("counts surahs while it downloads surahs", async () => {
    installEnv();
    const { result } = await renderReady();
    await startAndFinish(result);

    expect(result.current.progressUnit).toBe("surahs");
    expect(result.current.progress).toBe(TOTAL_SURAHS);
    expect(result.current.total).toBe(TOTAL_SURAHS);
  });

  it("checks again when the panel is shown again, and is done once the files are there", async () => {
    const { env } = installEnv({ preCached: allSurahPaths });
    const hook = renderHook(({ active }) => useOfflineDownload({ active }), { initialProps: { active: true } });
    await waitFor(() => expect(hook.result.current.status).toBe("error"));

    // The visitor browsed online in the meantime: the worker cached what the pages load.
    hook.rerender({ active: false });
    env.stored.add(APP_JS_PATH);
    env.stored.add(LAZY_JS_PATH);
    hook.rerender({ active: true });

    await waitFor(() => expect(hook.result.current.status).toBe("done"));
    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.failedAssetCount).toBe(0);
  });

  it("keeps what a failed download reported when the panel is shown again", async () => {
    installEnv({ networkErrors: ["/surah/5"] });
    const hook = renderHook(({ active }) => useOfflineDownload({ active }), { initialProps: { active: true } });
    await waitFor(() => expect(hook.result.current.status).not.toBe("checking"));
    await startAndFinish(hook.result);
    expect(hook.result.current.status).toBe("error");

    hook.rerender({ active: false });
    hook.rerender({ active: true });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    expect(hook.result.current.status).toBe("error");
    expect(hook.result.current.failures).toEqual([{ surah: 5, reason: "network" }]);
  });

  it("knows after a reload how many surahs are saved when not all are", async () => {
    installEnv({ preCached: allSurahPaths.slice(0, 10) });
    const { result } = await renderReady();

    expect(result.current.status).toBe("idle");
    expect(result.current.availableCount).toBe(10);
  });

  it("retry downloads only the surahs that failed", async () => {
    const { env, surahFetches, fetchMock } = installEnv({ networkErrors: ["/surah/5"] });
    const { result } = await renderReady();
    await startAndFinish(result);
    expect(result.current.status).toBe("error");

    env.networkErrors.clear();
    fetchMock.mockClear();
    await act(async () => {
      await result.current.retry();
    });

    expect(surahFetches()).toEqual(["/surah/5"]);
    expect(result.current.status).toBe("done");
    expect(result.current.failures).toEqual([]);
  });

  it("is unsupported when the browser has no Cache Storage", async () => {
    installEnv({ withCaches: false });
    const { result } = await renderReady();
    expect(result.current.status).toBe("unsupported");
  });
});

/**
 * @vitest-environment jsdom
 *
 * A field is in the static HTML before its script runs. What a visitor types into it in that
 * time is in the DOM but not in the state, which starts empty: the next render would wipe it
 * (measured on production with scripts delayed by 2 s: the text was lost in Chromium, Firefox
 * and WebKit). The hook hands the typed text to the state once, when the field comes to life.
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, afterEach } from "vitest";
import { act, useRef, useState } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { render, cleanup } from "@testing-library/react";
import { useTextTypedBeforeHydration } from "../useTextTypedBeforeHydration";
import { SearchInput } from "@/components/surahs/SearchInput";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Field() {
  const [text, setText] = useState("");
  const [, setTick] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useTextTypedBeforeHydration(ref, setText);
  return (
    <>
      <input ref={ref} aria-label="field" value={text} onChange={(e) => setText(e.target.value)} />
      <output>{text}</output>
      <button onClick={() => setTick((n) => n + 1)}>again</button>
    </>
  );
}

function SurahFilter() {
  const [query, setQuery] = useState("");
  return (
    <>
      <SearchInput value={query} onChange={setQuery} />
      <output>{query}</output>
    </>
  );
}

let root: Root | undefined;
let container: HTMLElement | undefined;

/** Renders the static HTML, lets `type` change the field as a visitor would, then hydrates. */
async function hydrateAfterTyping(ui: React.ReactElement, typed: string) {
  container = document.createElement("div");
  container.innerHTML = renderToString(ui);
  document.body.appendChild(container);
  const input = container.querySelector("input")!;
  input.value = typed;
  await act(async () => {
    root = hydrateRoot(container!, ui);
  });
  return { input, output: container.querySelector("output")! };
}

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  container?.remove();
  cleanup();
});

describe("useTextTypedBeforeHydration", () => {
  it("hands text typed before hydration to the state", async () => {
    const { input, output } = await hydrateAfterTyping(<Field />, "Rahman");
    expect(output).toHaveTextContent("Rahman");
    expect(input).toHaveValue("Rahman");
  });

  it("keeps the text through later renders", async () => {
    const { input } = await hydrateAfterTyping(<Field />, "Rahman");
    await act(async () => container!.querySelector("button")!.click());
    expect(input).toHaveValue("Rahman");
  });

  it("leaves an untouched field empty", async () => {
    const { input, output } = await hydrateAfterTyping(<Field />, "");
    expect(output).toHaveTextContent("");
    expect(input).toHaveValue("");
  });

  it("does nothing on a client render, where the field starts from the state", () => {
    const { container: rendered } = render(<Field />);
    expect(rendered.querySelector("output")).toHaveTextContent("");
  });
});

describe("the surah list's filter", () => {
  it("keeps what was typed before hydration", async () => {
    const { input, output } = await hydrateAfterTyping(<SurahFilter />, "jasin");
    expect(output).toHaveTextContent("jasin");
    expect(input).toHaveValue("jasin");
  });
});

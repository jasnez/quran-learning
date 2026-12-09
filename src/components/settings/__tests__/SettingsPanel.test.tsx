/**
 * @vitest-environment jsdom
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SettingsPanel } from "../SettingsPanel";
import { SELECTED_CLASSES } from "@/components/ui";
import { usePlayerStore } from "@/store/playerStore";

const mockSetTheme = vi.fn();
const mockSetArabicFontSize = vi.fn();
const mockSetArabicFontStyle = vi.fn();
const mockToggleTransliteration = vi.fn();
const mockToggleTranslation = vi.fn();
const mockToggleTajwidColors = vi.fn();
const mockSetTajwidDisplay = vi.fn();
const mockSetReciter = vi.fn();
const mockSetPlaybackSpeed = vi.fn();
const mockCycleRepeatMode = vi.fn();
const mockSetRepeatMode = vi.fn();
const mockToggleAutoPlayNext = vi.fn();

const defaultStore = {
  theme: "light" as const,
  arabicFontSize: 28,
  arabicFontStyle: "naskh" as "naskh" | "uthmanic",
  showTransliteration: true,
  showTranslation: true,
  showTajwidColors: true,
  showTajwidLines: false,
  selectedReciterId: "mishary-alafasy",
  playbackSpeed: 1,
  repeatMode: "off" as "off" | "surah" | "ayah",
  autoPlayNext: true,
  setTheme: mockSetTheme,
  setArabicFontSize: mockSetArabicFontSize,
  setArabicFontStyle: mockSetArabicFontStyle,
  toggleTransliteration: mockToggleTransliteration,
  toggleTranslation: mockToggleTranslation,
  toggleTajwidColors: mockToggleTajwidColors,
  setTajwidDisplay: mockSetTajwidDisplay,
  setReciter: mockSetReciter,
  setPlaybackSpeed: mockSetPlaybackSpeed,
  cycleRepeatMode: mockCycleRepeatMode,
  setRepeatMode: mockSetRepeatMode,
  toggleAutoPlayNext: mockToggleAutoPlayNext,
};

vi.mock("@/store/settingsStore", () => ({
  useSettingsStore: vi.fn((selector: (s: typeof defaultStore) => unknown) => selector(defaultStore)),
}));

const offline = vi.hoisted(() => {
  const initial = {
    status: "idle" as string,
    error: null as string | null,
    progress: 0,
    total: 114,
    progressPercent: 0,
    progressUnit: "surahs" as string,
    availableCount: 0,
    failures: [] as { surah: number; reason: string; httpStatus?: number }[],
    failedAssetCount: 0,
  };
  return { initial, state: { ...initial }, start: vi.fn(), retry: vi.fn(), cancel: vi.fn() };
});

vi.mock("@/hooks/useOfflineDownload", () => ({
  TOTAL_SURAHS: 114,
  useOfflineDownload: () => ({ ...offline.state, start: offline.start, retry: offline.retry, cancel: offline.cancel }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  offline.state = { ...offline.initial };
  cleanup();
  document.body.innerHTML = "";
  defaultStore.theme = "light";
  defaultStore.arabicFontSize = 28;
  defaultStore.arabicFontStyle = "naskh";
  defaultStore.showTransliteration = true;
  defaultStore.showTranslation = true;
  defaultStore.showTajwidColors = true;
  defaultStore.showTajwidLines = false;
  defaultStore.playbackSpeed = 1;
  defaultStore.repeatMode = "off";
  defaultStore.autoPlayNext = true;
});

describe("SettingsPanel", () => {
  it("when open, renders panel with settings content", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: /settings|postavke/i })).toBeInTheDocument();
  });

  // QA section 5: the closed panel was aria-hidden but its ~24 controls stayed in the Tab order.
  it("when closed, is a closed native dialog, so its controls are out of the Tab order", () => {
    const { container } = render(<SettingsPanel isOpen={false} onClose={() => {}} />);
    const dialog = container.querySelector("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog!.open).toBe(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /zatvori/i })).not.toBeInTheDocument();
  });

  it("opens as a modal (showModal), which makes the page inert and keeps focus in the panel", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const { container, rerender } = render(<SettingsPanel isOpen={false} onClose={() => {}} />);
    expect(showModal).not.toHaveBeenCalled();
    rerender(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(showModal).toHaveBeenCalledTimes(1);
    const dialog = container.querySelector("dialog")!;
    expect(dialog.open).toBe(true);
    // The native modal already is a named, modal dialog; no hand-made ARIA on top.
    expect(dialog).not.toHaveAttribute("role");
    expect(dialog).not.toHaveAttribute("aria-modal");
    expect(dialog).not.toHaveAttribute("aria-hidden");
    expect(screen.getByRole("dialog", { name: "Postavke" })).toBe(dialog);
    showModal.mockRestore();
  });

  // The slide-out keeps the closed dialog on screen for 200ms (display is transitioned); its
  // controls must not take focus or clicks in that time.
  it("is inert while closed, already when close() starts the exit animation", () => {
    const inertAtClose: boolean[] = [];
    const close = vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (this: HTMLDialogElement) {
      inertAtClose.push(this.hasAttribute("inert"));
      this.removeAttribute("open");
    });
    try {
      const { container, rerender } = render(<SettingsPanel isOpen={false} onClose={() => {}} />);
      const dialog = container.querySelector("dialog")!;
      expect(dialog).toHaveAttribute("inert");
      rerender(<SettingsPanel isOpen={true} onClose={() => {}} />);
      expect(dialog).not.toHaveAttribute("inert");
      rerender(<SettingsPanel isOpen={false} onClose={() => {}} />);
      expect(inertAtClose).toEqual([true]);
      expect(dialog).toHaveAttribute("inert");
    } finally {
      close.mockRestore();
    }
  });

  it("closes the dialog when the parent closes it", () => {
    const { container, rerender } = render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    rerender(<SettingsPanel isOpen={false} onClose={() => {}} />);
    expect(container.querySelector("dialog")!.open).toBe(false);
  });

  it("reports a close by the browser (Esc, back gesture, light dismiss) through onClose", () => {
    const onClose = vi.fn();
    const { container } = render(<SettingsPanel isOpen={true} onClose={onClose} />);
    container.querySelector("dialog")!.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("starts with the reading settings, with the font size control", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings[0]).toBe("Čitanje");
    expect(headings).toContain("Zvuk");
    expect(screen.queryByText("Prikaz")).toBeNull();
    expect(screen.getByText("Veličina arapskih slova")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Manja slova" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Veća slova" })).toBeInTheDocument();
  });

  it("has Arabic script options (Moderno, Klasično)", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.getByText("Arapsko pismo")).toBeInTheDocument();
    const script = within(screen.getByRole("group", { name: "Arapsko pismo" }));
    expect(script.getByRole("radio", { name: "Moderno" })).toBeChecked();
    expect(script.getByRole("radio", { name: "Klasično" })).not.toBeChecked();
    expect(
      screen.getByText("Klasično pismo ima tradicionalniji oblik slova; moderno je jednostavnije."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/uthmanic/i)).toBeNull();
  });

  it("clicking Klasično calls setArabicFontStyle with \"uthmanic\" (saved key unchanged)", async () => {
    const user = userEvent.setup();
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const uthmanicBtn = screen.getByRole("radio", { name: "Klasično" });
    await user.click(uthmanicBtn);
    expect(mockSetArabicFontStyle).toHaveBeenCalledWith("uthmanic");
  });

  it("clicking Moderno calls setArabicFontStyle with \"naskh\"", async () => {
    const user = userEvent.setup();
    defaultStore.arabicFontStyle = "uthmanic";
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const naskhBtn = screen.getByRole("radio", { name: "Moderno" });
    await user.click(naskhBtn);
    expect(mockSetArabicFontStyle).toHaveBeenCalledWith("naskh");
  });

  it("has transliteration toggle in Display section", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const toggle = screen.getByRole("switch", { name: /transkripcija/i });
    expect(toggle).toBeInTheDocument();
  });

  it("has translation toggle in Display section", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.getByRole("switch", { name: /translation|prijevod/i })).toBeInTheDocument();
  });

  describe("Tedžvid: Isključeno / Boje / Boje i linije", () => {
    function tajwidRadios() {
      const group = screen.getByRole("group", { name: "Tedžvid" });
      return ["Isključeno", "Boje", "Boje i linije"].map((name) => within(group).getByRole("radio", { name }));
    }

    it.each([
      [false, false, 0],
      [false, true, 0],
      [true, false, 1],
      [true, true, 2],
    ])("colors %s, lines %s: option %i is checked", (colors, lines, checked) => {
      defaultStore.showTajwidColors = colors;
      defaultStore.showTajwidLines = lines;
      render(<SettingsPanel isOpen={true} onClose={() => {}} />);
      const radios = tajwidRadios();
      radios.forEach((r, i) => expect(r, String(i)).toHaveProperty("checked", i === checked));
    });

    it("describes the choice: lines tell the rules apart when colors are hard to tell apart", () => {
      render(<SettingsPanel isOpen={true} onClose={() => {}} />);
      expect(screen.getByRole("group", { name: "Tedžvid" })).toHaveAccessibleDescription(
        "Linije razlikuju pravila i kad se boje teško razlikuju: puna, tačkice, crtice, dvostruka.",
      );
    });

    it("choosing an option calls setTajwidDisplay", async () => {
      const user = userEvent.setup();
      render(<SettingsPanel isOpen={true} onClose={() => {}} />);
      const [off, , lines] = tajwidRadios();
      await user.click(lines);
      expect(mockSetTajwidDisplay).toHaveBeenLastCalledWith("lines");
      await user.click(off);
      expect(mockSetTajwidDisplay).toHaveBeenLastCalledWith("off");
      expect(screen.queryByRole("switch", { name: /tedžvid/i })).toBeNull();
    });
  });

  it("has Audio Settings section with reciter and speed", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.getByRole("heading", { name: /zvuk/i })).toBeInTheDocument();
    expect(screen.getByText(/Mishary Alafasy/i)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Brzina" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "1,5×" })).toBeInTheDocument();
  });

  it("has repeat mode and auto-play next controls", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.getByRole("group", { name: /ponavljanje/i })).toBeInTheDocument();
    // QA P2-8: the switch turns on going on to the next surah (ayahs always follow each
    // other). Its name matches the player's own toggle ("Pusti sljedeću suru"), the owner's
    // choice of 2026-11-19.
    expect(screen.getByRole("switch", { name: "Pusti sljedeću suru" })).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: /sljedeći ajet/i })).not.toBeInTheDocument();
  });

  // QA section 5: repeat has three states, so a two-state switch (on/off) misreports it.
  it("offers the three repeat modes as one choice with the current one checked", () => {
    defaultStore.repeatMode = "surah";
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.queryByRole("switch", { name: /ponavljanje/i })).not.toBeInTheDocument();
    const group = within(screen.getByRole("group", { name: /ponavljanje/i }));
    expect(group.getByRole("radio", { name: "Isključeno" })).not.toBeChecked();
    expect(group.getByRole("radio", { name: "Sura" })).toBeChecked();
    expect(group.getByRole("radio", { name: "Ajet" })).not.toBeChecked();
  });

  it("offers the three themes as one choice, with the current one checked", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const theme = within(screen.getByRole("group", { name: "Tema" }));
    expect(theme.getAllByRole("radio").map((r) => r.closest("label")?.textContent)).toEqual([
      "Svijetla",
      "Hartija",
      "Tamna",
    ]);
    expect(theme.getByRole("radio", { name: "Svijetla" })).toBeChecked();
    expect(screen.queryByRole("button", { name: /više opcija/i })).toBeNull();
  });

  it("calling onClose when close button clicked", async () => {
    const onClose = vi.fn();
    render(<SettingsPanel isOpen={true} onClose={onClose} />);
    const closeBtn = screen.getByRole("button", { name: /close|zatvori/i });
    await userEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe("light dismiss where the browser has no closedby (Safari)", () => {
    function renderOpenPanel(onClose: () => void) {
      const { container } = render(<SettingsPanel isOpen={true} onClose={onClose} />);
      const dialog = container.querySelector("dialog")!;
      // The panel is the right-hand strip from x=400; everything left of it is the backdrop.
      vi.spyOn(dialog, "getBoundingClientRect").mockReturnValue({
        left: 400, right: 800, top: 0, bottom: 600, width: 400, height: 600, x: 400, y: 0,
        toJSON: () => ({}),
      } as DOMRect);
      return dialog;
    }

    it("closes on a press and release on the backdrop", () => {
      expect("closedBy" in HTMLDialogElement.prototype).toBe(false);
      const onClose = vi.fn();
      const dialog = renderOpenPanel(onClose);
      fireEvent.pointerDown(dialog, { clientX: 100, clientY: 300 });
      fireEvent.pointerUp(dialog, { clientX: 100, clientY: 300 });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(dialog.open).toBe(false);
    });

    it("stays open for a press inside the panel, also when it ends on the backdrop (text selection)", () => {
      const onClose = vi.fn();
      const dialog = renderOpenPanel(onClose);
      fireEvent.pointerDown(dialog, { clientX: 500, clientY: 300 });
      fireEvent.pointerUp(dialog, { clientX: 500, clientY: 300 });
      fireEvent.pointerDown(dialog, { clientX: 500, clientY: 300 });
      fireEvent.pointerUp(dialog, { clientX: 100, clientY: 300 });
      expect(onClose).not.toHaveBeenCalled();
      expect(dialog.open).toBe(true);
    });
  });

  it("announces the letter size with what it is, not a bare number", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const live = screen.getByText("28").closest("[aria-live='polite']")!;
    expect(live).toHaveTextContent("Veličina slova: 28");
    expect(screen.getByText("Veličina slova:")).toHaveClass("sr-only");
  });

  it("font size decrease button calls setArabicFontSize with smaller value", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const decrease = screen.getByRole("button", { name: "Manja slova" });
    await userEvent.click(decrease);
    expect(mockSetArabicFontSize).toHaveBeenCalledWith(24);
  });

  it("font size increase button calls setArabicFontSize with larger value", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const increase = screen.getByRole("button", { name: "Veća slova" });
    await userEvent.click(increase);
    expect(mockSetArabicFontSize).toHaveBeenCalledWith(32);
  });

  it("font size cannot go below 20", async () => {
    defaultStore.arabicFontSize = 20;
    const { useSettingsStore } = await import("@/store/settingsStore");
    vi.mocked(useSettingsStore).mockImplementation((s) =>
      s(defaultStore as unknown as ReturnType<typeof useSettingsStore.getState>)
    );
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const decrease = screen.getByRole("button", { name: "Manja slova" });
    expect(decrease).toBeDisabled();
  });

  it("font size cannot exceed 44", async () => {
    defaultStore.arabicFontSize = 44;
    const { useSettingsStore } = await import("@/store/settingsStore");
    vi.mocked(useSettingsStore).mockImplementation((s) =>
      s(defaultStore as unknown as ReturnType<typeof useSettingsStore.getState>)
    );
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const increase = screen.getByRole("button", { name: "Veća slova" });
    expect(increase).toBeDisabled();
  });

  it("toggling transliteration switch calls toggleTransliteration", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const toggle = screen.getByRole("switch", { name: /transkripcija/i });
    await userEvent.click(toggle);
    expect(mockToggleTransliteration).toHaveBeenCalled();
  });

  // The theme radios are visually hidden inside their labels, so the label shows the focus.
  it("theme options show a focus ring when their radio has keyboard focus", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    for (const name of [/svijetla/i, /tamna/i, /hartija/i]) {
      const label = screen.getByRole("radio", { name }).closest("label");
      expect(label).toHaveClass("has-[:focus-visible]:outline-2", "has-[:focus-visible]:outline-accent-text");
    }
  });

  it("selecting Dark theme calls setTheme with dark", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const dark = screen.getByRole("radio", { name: /dark|tamna/i });
    await userEvent.click(dark);
    expect(mockSetTheme).toHaveBeenCalledWith("dark");
  });

  it("selecting the Hartija theme calls setTheme with sepia (the stored value)", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const sepia = screen.getByRole("radio", { name: /hartija/i });
    await userEvent.click(sepia);
    expect(mockSetTheme).toHaveBeenCalledWith("sepia");
  });

  it("clicking playback speed 1.5x calls setPlaybackSpeed with 1.5", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const speed = screen.getByRole("radio", { name: "1,5×" });
    await userEvent.click(speed);
    expect(mockSetPlaybackSpeed).toHaveBeenCalledWith(1.5);
  });

  it("writes speeds with a decimal comma and the multiplication sign", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const group = within(screen.getByRole("group", { name: "Brzina" }));
    for (const name of ["0,5×", "0,75×", "1×", "1,25×", "1,5×"]) {
      expect(group.getByRole("radio", { name }).closest("label")).toHaveTextContent(name);
    }
  });

  it("names the pause options with the right form of sekunda", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const pause = within(screen.getByRole("group", { name: "Pauza između ajeta" }));
    for (const name of ["Odmah", "3 sekunde", "5 sekundi", "10 sekundi", "Ručno"]) {
      expect(pause.getByRole("radio", { name })).toBeInTheDocument();
    }
  });

  it("choosing a repeat mode sets exactly that mode", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const group = within(screen.getByRole("group", { name: /ponavljanje/i }));
    await userEvent.click(group.getByRole("radio", { name: "Ajet" }));
    expect(mockSetRepeatMode).toHaveBeenCalledWith("ayah");
    expect(mockCycleRepeatMode).not.toHaveBeenCalled();
  });

  // Phase 4, D5: everything about reading in one group, in the order of the handoff.
  it("orders the reading group: size, script, transcription, translation, tajwid, following, theme", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const section = screen.getByRole("heading", { name: "Čitanje" }).closest("section")!;
    const marks = [
      within(section).getByRole("button", { name: "Manja slova" }),
      within(section).getByRole("group", { name: "Arapsko pismo" }),
      within(section).getByRole("switch", { name: "Transkripcija" }),
      within(section).getByRole("switch", { name: "Prijevod" }),
      within(section).getByRole("group", { name: "Tedžvid" }),
      within(section).getByRole("group", { name: "Praćenje uz zvuk" }),
      within(section).getByRole("group", { name: "Tema" }),
    ];
    for (let i = 1; i < marks.length; i++) {
      expect(marks[i - 1].compareDocumentPosition(marks[i]) & Node.DOCUMENT_POSITION_FOLLOWING, String(i)).toBeTruthy();
    }
  });

  it("chooses between following by ayah and word by word (the player store's mode)", async () => {
    usePlayerStore.setState({ wordByWordMode: false });
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const following = within(screen.getByRole("group", { name: "Praćenje uz zvuk" }));
    expect(following.getByRole("radio", { name: "Po ajetu" })).toBeChecked();
    await userEvent.click(following.getByRole("radio", { name: "Riječ po riječ" }));
    expect(usePlayerStore.getState().wordByWordMode).toBe(true);
    await userEvent.click(following.getByRole("radio", { name: "Po ajetu" }));
    expect(usePlayerStore.getState().wordByWordMode).toBe(false);
  });

  it("holds the legend of the colors under the tajwid choice, only while colors are on", () => {
    const { unmount } = render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const legend = screen.getByRole("button", { name: "Šta znače boje" });
    const tajwid = screen.getByRole("group", { name: "Tedžvid" });
    expect(tajwid.compareDocumentPosition(legend) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    defaultStore.showTajwidColors = false;
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Šta znače boje" })).toBeNull();
    defaultStore.showTajwidColors = true;
  });

  it("closes when a rule's lesson is opened from the legend", async () => {
    const onClose = vi.fn();
    render(<SettingsPanel isOpen={true} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Šta znače boje" }));
    const lesson = screen.getByRole("link", { name: "medd" });
    lesson.addEventListener("click", (e) => e.preventDefault());
    await userEvent.click(lesson);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("uses radios and switches for every choice: no pressed buttons, and one selected look", () => {
    const { container } = render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    expect(container.querySelector("[aria-pressed]")).toBeNull();
    const checked = screen.getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked);
    expect(checked.length).toBeGreaterThanOrEqual(6);
    for (const radio of checked) expect(radio.closest("label")).toHaveClass(...SELECTED_CLASSES.split(" "));
  });

  it("writes group titles in plain case", () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    for (const heading of screen.getAllByRole("heading", { level: 3 })) {
      expect(heading.className).not.toMatch(/uppercase/);
    }
  });

  it("auto-play next switch calls toggleAutoPlayNext", async () => {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    const toggle = screen.getByRole("switch", { name: "Pusti sljedeću suru" });
    await userEvent.click(toggle);
    expect(mockToggleAutoPlayNext).toHaveBeenCalled();
  });
});

describe("SettingsPanel offline download", () => {
  function offlineRegion() {
    render(<SettingsPanel isOpen={true} onClose={() => {}} />);
    return within(screen.getByRole("region", { name: "Čitanje bez interneta" }));
  }

  it("says plainly that the download is text only and audio needs the internet", () => {
    const region = offlineRegion();
    expect(
      region.getByText(/Snimci učača nisu uključeni: za slušanje treba internet\./),
    ).toBeInTheDocument();
    expect(region.getByText(/arapski, transkripciju i prijevod\) i čitaj bez interneta/)).toBeInTheDocument();
  });

  it("shows how many surahs are already saved after a reload", () => {
    offline.state.availableCount = 10;
    const region = offlineRegion();
    expect(region.getByText("Preuzeto: 10 od 114 sura.")).toBeInTheDocument();
  });

  it("shows done only with every surah saved", () => {
    offline.state.status = "done";
    offline.state.availableCount = 114;
    const region = offlineRegion();
    expect(region.getByText("Svih 114 sura je preuzeto. Čitanje radi i bez interneta.")).toBeInTheDocument();
  });

  it("names the surahs that failed and retries only those", async () => {
    offline.state.status = "error";
    offline.state.error = "incomplete";
    offline.state.availableCount = 112;
    offline.state.failures = [
      { surah: 5, reason: "network" },
      { surah: 17, reason: "http", httpStatus: 500 },
    ];
    const region = offlineRegion();
    expect(region.getByText("Preuzimanje nije završeno.")).toBeInTheDocument();
    expect(region.getByText("Nedostaju 2 sure: 5, 17.")).toBeInTheDocument();
    await userEvent.click(region.getByRole("button", { name: /pokušaj ponovo/i }));
    expect(offline.retry).toHaveBeenCalled();
    expect(offline.start).not.toHaveBeenCalled();
  });

  it("gives each failure a plain hint on what happened and what to do", () => {
    offline.state.status = "error";
    offline.state.error = "incomplete";
    offline.state.failures = [
      { surah: 5, reason: "network" },
      { surah: 17, reason: "http", httpStatus: 503 },
      { surah: 20, reason: "not-saved" },
    ];
    const region = offlineRegion();
    expect(region.getByText("Možda nema internet veze.")).toBeInTheDocument();
    expect(region.getByText("Server trenutno ne odgovara (greška 503). Pokušaj kasnije.")).toBeInTheDocument();
    expect(
      region.getByText("Preglednik ih nije sačuvao; provjeri ima li telefon slobodnog prostora."),
    ).toBeInTheDocument();
  });

  it("names the buttons by what they do", () => {
    offline.state.status = "idle";
    expect(offlineRegion().getByRole("button", { name: "Preuzmi sve sure (40 MB)" })).toBeInTheDocument();
    cleanup();
    offline.state.status = "downloading";
    offline.state.total = 114;
    expect(offlineRegion().getByRole("button", { name: "Prekini preuzimanje" })).toBeInTheDocument();
    cleanup();
    offline.state.status = "checking";
    expect(offlineRegion().getByText("Provjera preuzetih sura…")).toBeInTheDocument();
  });

  it("reports static files that were not saved", () => {
    offline.state.status = "error";
    offline.state.error = "incomplete";
    offline.state.availableCount = 114;
    offline.state.failedAssetCount = 2;
    const region = offlineRegion();
    expect(region.getByText("Nedostaju 2 dijela aplikacije potrebna za prikaz sura.")).toBeInTheDocument();
  });

  it("agrees the verb and noun with one missing surah", () => {
    offline.state.status = "error";
    offline.state.error = "incomplete";
    offline.state.failures = [{ surah: 5, reason: "network" }];
    const region = offlineRegion();
    expect(region.getByText("Nedostaje 1 sura: 5.")).toBeInTheDocument();
  });

  it("agrees the verb and noun with five or more missing surahs", () => {
    offline.state.status = "error";
    offline.state.error = "incomplete";
    offline.state.failures = [2, 3, 4, 5, 6].map((surah) => ({ surah, reason: "network" }));
    const region = offlineRegion();
    expect(region.getByText("Nedostaje 5 sura: 2, 3, 4, 5, 6.")).toBeInTheDocument();
  });

  it("uses the singular and the many form for missing app files", () => {
    offline.state.status = "error";
    offline.state.error = "incomplete";
    offline.state.failedAssetCount = 1;
    expect(offlineRegion().getByText("Nedostaje 1 dio aplikacije potreban za prikaz sura.")).toBeInTheDocument();
    cleanup();
    offline.state.failedAssetCount = 5;
    expect(offlineRegion().getByText("Nedostaje 5 dijelova aplikacije potrebnih za prikaz sura.")).toBeInTheDocument();
  });

  it("shows the progress in parts of the app, not as 0 od 0 sura, while only files are downloaded", () => {
    offline.state.status = "downloading";
    offline.state.progressUnit = "files";
    offline.state.progress = 3;
    offline.state.total = 19;
    offline.state.progressPercent = 16;
    const region = offlineRegion();
    expect(region.getByText("Preuzimanje dijelova aplikacije: 3 od 19")).toBeInTheDocument();
    expect(region.queryByText(/od \d+ sura$/)).not.toBeInTheDocument();
  });

  it("shows the download progress as N od M sura", () => {
    offline.state.status = "downloading";
    offline.state.progress = 37;
    offline.state.total = 114;
    const region = offlineRegion();
    expect(region.getByText("Preuzimanje: 37 od 114 sura")).toBeInTheDocument();
  });

  it("explains that nothing was saved when the service worker does not control the page", () => {
    offline.state.status = "error";
    offline.state.error = "not-controlled";
    const region = offlineRegion();
    expect(
      region.getByText(
        "Preuzimanje još ne radi na ovoj stranici. Osvježi stranicu i pokušaj ponovo.",
      ),
    ).toBeInTheDocument();
  });

  it("says when the browser cannot save pages for offline use", () => {
    offline.state.status = "unsupported";
    const region = offlineRegion();
    expect(region.getByText(/ne može preuzeti sure/)).toBeInTheDocument();
    expect(region.queryByRole("button", { name: /preuzmi/i })).toBeNull();
  });
});

// @vitest-environment jsdom
//
// The home result card: one big Play, Flip · Redo · Share behind More, and no
// row that can be wider than the phone.
//
// Tom, 2026-12-05, iPhone Pro, production 1f1d5e2: the card's header held
// Flip · Redo · Share · Play as four small pills beside its label, in a row
// that could not wrap. Measured in headless Chrome it was 342 px of pills in
// English (406 in Spanish) starting 144 px into the screen, so the page laid
// out 486 / 545 px wide on a 375–430 px phone and slid sideways; with unsteady
// hands he re-pressed a 30 px pill on a panning page many times.
//
// The first half of this file mounts components/ResultActions.tsx and walks
// the menu: it opens, each row calls the handler it was given exactly once and
// closes, and it closes on Close, on a tap outside and on Escape. The second
// half reads the source, because CI has no layout — it pins the structural
// choices that keep the card inside the phone, the way
// tests/nav-tap-targets.test.ts does for the header.
// tests/live-fire/home-width-browser-check.mjs is what measured it, at 375,
// 393 and 430 px in both languages, and is the thing to re-run when the card
// or the voice row changes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ResultActions, type ResultActionsProps } from "@/components/ResultActions";
import { copyFor } from "@/lib/chrome/copy";

const en = copyFor("en");

function mount(props: Partial<ResultActionsProps> = {}) {
  const handlers = { onPlay: vi.fn(), onFlip: vi.fn(), onRedo: vi.fn(), onShare: vi.fn() };
  const view = render(createElement(ResultActions, { labels: en, ...handlers, ...props }));
  return { ...handlers, ...view };
}

const menu = () => document.querySelector("[data-more-menu]");
const row = (name: string) => document.querySelector(`[data-more-row="${name}"]`) as HTMLButtonElement | null;
const openMenu = () => fireEvent.click(screen.getByRole("button", { name: en.moreAria }));

afterEach(cleanup);

describe("Play", () => {
  it("is on the card without opening anything, and one tap plays", () => {
    const { onPlay, onFlip, onRedo, onShare } = mount();
    expect(menu()).toBeNull();
    const play = screen.getByRole("button", { name: en.playAria });
    expect(play.textContent).toContain(en.play);
    fireEvent.click(play);
    expect(onPlay).toHaveBeenCalledTimes(1);
    for (const other of [onFlip, onRedo, onShare]) expect(other).not.toHaveBeenCalled();
  });

  it("is replaced by the text-only note, never by a dead button", () => {
    mount({ onPlay: undefined, onShare: undefined, onRedo: undefined });
    expect(document.querySelector("[data-play-button]")).toBeNull();
    expect(screen.getByText(/Text only/)).toBeTruthy();
    // Flip is still a real action for a text-only language.
    openMenu();
    expect(row("flip")).not.toBeNull();
    expect(row("share")).toBeNull();
    expect(row("redo")).toBeNull();
  });
});

describe("the More menu", () => {
  it("is closed until More is tapped, then holds Flip, Redo, Share and Close", () => {
    mount();
    for (const name of ["flip", "redo", "share", "close"]) expect(row(name)).toBeNull();
    const more = screen.getByRole("button", { name: en.moreAria });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(menu()?.getAttribute("role")).toBe("dialog");
    expect(row("flip")?.textContent).toContain(en.flip);
    expect(row("flip")?.getAttribute("title")).toBe(en.flipTitle);
    expect(row("redo")?.textContent).toContain(en.redo);
    expect(row("share")?.textContent).toContain(en.share);
    expect(row("close")?.textContent).toContain(en.close);
  });

  it.each([
    ["flip", "onFlip"],
    ["redo", "onRedo"],
    ["share", "onShare"]
  ] as const)("%s calls the handler it was given, once, and closes the menu", (name, key) => {
    const handlers = mount();
    openMenu();
    fireEvent.click(row(name)!);
    expect(handlers[key]).toHaveBeenCalledTimes(1);
    for (const other of ["onPlay", "onFlip", "onRedo", "onShare"] as const) {
      if (other !== key) expect(handlers[other]).not.toHaveBeenCalled();
    }
    expect(menu()).toBeNull();
  });

  it("calls the handler inside the tap, not after it", () => {
    // Share hands a File to navigator.share and Flip blesses the audio
    // element: both need the user's gesture, so nothing may defer the call.
    let during = false;
    const onShare = vi.fn(() => {
      during = true;
    });
    mount({ onShare });
    openMenu();
    fireEvent.click(row("share")!);
    expect(during).toBe(true);
  });

  it("closes on the Close row, on a tap outside and on Escape — and fires nothing", () => {
    const handlers = mount();
    openMenu();
    fireEvent.click(row("close")!);
    expect(menu()).toBeNull();

    openMenu();
    fireEvent.click(document.querySelector("[data-more-backdrop]")!);
    expect(menu()).toBeNull();

    openMenu();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu()).toBeNull();

    for (const h of [handlers.onPlay, handlers.onFlip, handlers.onRedo, handlers.onShare]) {
      expect(h).not.toHaveBeenCalled();
    }
  });

  it("offers only the actions it was handed", () => {
    // Auto-detect on (no Flip), not a founder's kept turn (no Redo).
    mount({ onFlip: undefined, onRedo: undefined });
    openMenu();
    expect(row("flip")).toBeNull();
    expect(row("redo")).toBeNull();
    expect(row("share")).not.toBeNull();
  });

  it("is not offered at all when there is nothing to put in it", () => {
    mount({ onFlip: undefined, onRedo: undefined, onShare: undefined });
    expect(document.querySelector("[data-more-button]")).toBeNull();
  });

  it("keeps a busy action from being tapped twice", () => {
    const { onFlip, onRedo, onShare } = mount({ flipDisabled: true, redoBusy: true, shareDisabled: true });
    openMenu();
    expect(row("redo")?.textContent).toContain(en.redoBusy);
    for (const name of ["flip", "redo", "share"]) {
      expect(row(name)?.disabled).toBe(true);
      fireEvent.click(row(name)!);
    }
    for (const h of [onFlip, onRedo, onShare]) expect(h).not.toHaveBeenCalled();
  });

  it("reads in Spanish on a Spanish phone", () => {
    const es = copyFor("es");
    render(createElement(ResultActions, { labels: es, onPlay: () => {}, onFlip: () => {}, onShare: () => {} }));
    fireEvent.click(screen.getByRole("button", { name: es.moreAria }));
    expect(es.more).not.toBe(en.more);
    expect(row("flip")?.textContent).toContain(es.flip);
    expect(row("share")?.textContent).toContain(es.share);
    expect(row("close")?.textContent).toContain(es.close);
  });
});

// ── By source: what CI can read about a layout ─────────────────────────────
function read(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

/** Source minus commentary — a comment describing a class is not a class. */
function code(path: string): string {
  return read(path)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*)/.test(line))
    .join("\n");
}

describe("the result card cannot be wider than the phone", () => {
  const shell = code("components/TranslatorShell.tsx");
  const actions = code("components/ResultActions.tsx");
  const cardStart = shell.indexOf("data-result-card");
  const card = shell.slice(cardStart, shell.indexOf("</section>", cardStart));

  it("has no action buttons of its own: they all come from ResultActions", () => {
    expect(card.length).toBeGreaterThan(200);
    expect(card).toContain("<ResultActions");
    // The old row: four <button>s inside the label's `justify-between` flex.
    expect(card).not.toMatch(/<button/);
    expect(card).not.toContain("justify-between");
  });

  it("hands over the same handlers, behind the same conditions as before", () => {
    // Flip hides under auto-detect for a spoken turn; a turn reloaded from
    // History has a known direction and keeps it (tests/history-reload.test.ts).
    expect(card).toMatch(/onFlip=\{autoDetect && !reloaded \? undefined : flipLast\}/);
    expect(card).toMatch(/flipDisabled=\{processing\}/);
    expect(card).toMatch(/onRedo=\{\(reviewId \|\| reloaded\) && !textOnlyTarget \? \(\) => void redoLast\(\) : undefined\}/);
    expect(card).toMatch(/onShare=\{textOnlyTarget \? undefined : \(\) => void shareTranslationAudio\(\)\}/);
    expect(card).toMatch(/shareDisabled=\{isAudioFetching\}/);
    expect(card).toMatch(/blessAudio\(\);\s*void speak\(translation\);/);
  });

  it("lays Play and More out as a row that shrinks instead of overflowing", () => {
    const rowClass = actions.match(/data-result-actions=""\s+className="([^"]*)"/)?.[1] ?? "";
    expect(rowClass).toContain("min-w-0");
    expect(rowClass).not.toMatch(/whitespace-nowrap|overflow-x/);
    const play = actions.slice(actions.indexOf("data-play-button"), actions.indexOf("data-more-button"));
    expect(play).toContain("flex-1");
    expect(play).toContain("min-w-0");
    expect(play).toContain("min-h-[56px]");
    const more = actions.slice(actions.indexOf("data-more-button"), actions.indexOf("data-more-backdrop"));
    expect(more).toContain("shrink-0");
    expect(more).toContain("min-h-[56px]");
  });

  it("gives every row of the sheet a 56 px floor and the full width", () => {
    const rowBase = actions.match(/const ROW =\s*"([^"]*)"/)?.[1] ?? "";
    expect(rowBase).toContain("min-h-[56px]");
    expect(rowBase).toContain("w-full");
    const rows = actions.match(/data-more-row="[a-z]+"[\s\S]*?className=\{`\$\{ROW\}/g) ?? [];
    expect(rows).toHaveLength(4);
  });

  it("does not hide overflow instead of fixing it", () => {
    for (const src of [shell, actions, code("app/layout.tsx"), read("app/globals.css")]) {
      expect(src).not.toMatch(/overflow-x-hidden|overflow-x:\s*hidden|overflow-x-clip|overflow-x:\s*clip/);
    }
  });
});

describe("the voice engine row shows every name whole", () => {
  const shell = code("components/TranslatorShell.tsx");
  const start = shell.indexOf("data-engine-row");
  const engineRow = shell.slice(start, shell.indexOf("BUILD_LABEL", start));

  it("never truncates a pill, and keeps each a thumb tall", () => {
    expect(start).toBeGreaterThan(-1);
    const pill = engineRow.slice(engineRow.indexOf("data-engine-pill"));
    expect(pill).not.toMatch(/\btruncate\b|text-ellipsis|overflow-hidden/);
    expect(pill).toContain("min-h-[44px]");
  });

  it("puts four engines two-and-two rather than four across", () => {
    expect(engineRow).toMatch(/engineChoices\.length === 4 \? "grid-cols-2" : "grid-cols-3"/);
    expect(engineRow).not.toContain("grid-cols-4");
  });

  it("keeps the label off the pills' line", () => {
    // The label used to sit beside the grid and took a quarter of the row.
    const before = shell.slice(shell.lastIndexOf("<div", shell.lastIndexOf("{s.voiceEngine}")), start);
    expect(before).toContain("flex-col");
  });

  it("changes nothing about which engines exist or who may pick them", () => {
    expect(shell).toContain('const BASE_ENGINE_CHOICES = ["elevenlabs", "fishaudio", "openai"] as Engine[];');
    expect(shell).toMatch(/googleTtsEnabled && founder\s*\? \[\.\.\.BASE_ENGINE_CHOICES, "google"\]/);
    expect(engineRow).toContain('const locked = eng !== "openai" && eng !== "google" && !subscriber;');
    expect(engineRow).toMatch(/engineTouchedRef\.current = true;\s*setEngine\(eng\);/);
  });
});

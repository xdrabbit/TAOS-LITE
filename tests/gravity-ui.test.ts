// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { GravityHub } from "@/components/gravity/GravityHub";
import { LearningPreview } from "@/components/gravity/LearningPreview";
import { gravityLesson } from "@/lib/gravity/lesson";
vi.mock("@/lib/authClient", () => ({
  authHeaders: async () => ({ Authorization: "Bearer synthetic" }),
}));
const renderHub = (userId = "synthetic-a") =>
  render(React.createElement(GravityHub, { userId, onClose: vi.fn() }));
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
async function arcade() {
  click(/^Arcade/);
  await screen.findByRole("heading", { name: "Sentence Builder" });
}
function solveTiles(text: string) {
  for (const word of text.split(" ")) click(new RegExp(`^${word}$`));
  click(/^(Check sentence|Comprobar frase)$/);
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_ENABLE_GRAVITY", "1");
  window.localStorage.clear();
  window.history.replaceState({}, "", "/tutor");
});
describe("learning hub", () => {
  it("keeps the existing tutor unchanged with the preview flag off, even on a deep link", () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_GRAVITY", "0");
    window.history.replaceState({}, "", "/tutor?gravity=1");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(
      React.createElement(
        LearningPreview,
        { userId: "a" },
        React.createElement("p", null, "Existing Tutor"),
      ),
    );
    expect(screen.getByText("Existing Tutor")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Learning hub/ })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([204, 404, 500])(
    "checks founder access with the signed-in token and fails closed (%s)",
    async (status) => {
      const fetcher = vi.fn().mockResolvedValue({ status });
      vi.stubGlobal("fetch", fetcher);
      render(
        React.createElement(
          LearningPreview,
          { userId: "a" },
          React.createElement("p", null, "Existing Tutor"),
        ),
      );
      await waitFor(() => expect(fetcher).toHaveBeenCalled());
      if (status === 204)
        await screen.findByRole("button", { name: /Learning hub/ });
      else {
        await waitFor(() =>
          expect(
            screen.queryByRole("button", { name: /Learning hub/ }),
          ).toBeNull(),
        );
      }
      expect(screen.getByText("Existing Tutor")).toBeTruthy();
      expect(fetcher.mock.calls[0][1]).toMatchObject({
        method: "POST",
        headers: { Authorization: "Bearer synthetic" },
      });
    },
  );
  it("does not expose a deep-linked hub when the founder request fails", async () => {
    window.history.replaceState({}, "", "/tutor?gravity=1");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(
      React.createElement(
        LearningPreview,
        { userId: "a" },
        React.createElement("p", null, "Existing Tutor"),
      ),
    );
    await waitFor(() =>
      expect(screen.getByText("Existing Tutor")).toBeTruthy(),
    );
    expect(screen.queryByRole("heading", { name: /possibility/ })).toBeNull();
  });
  it("reads bilingual lyrics without fetching audio or awarding game progress", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    renderHub();
    click(/^Sessions/);
    expect(screen.getByText(/no approved recording/)).toBeTruthy();
    expect(
      screen.getAllByText("Quiero aprender español").length,
    ).toBeGreaterThan(0);
    expect(fetcher).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
  });
  it("supports retry, undo, resume, unaided recall and transfer without duplicate advancement", async () => {
    const l = gravityLesson("en-es");
    const view = renderHub();
    await arcade();
    click("Yo");
    click("Check sentence");
    expect(screen.getByRole("status").textContent).toContain("Try this order");
    click("Undo");
    solveTiles(l.challenges[0].phrase.target);
    expect(screen.getByRole("status").textContent).toContain(
      "Correct construction",
    );
    view.unmount();
    renderHub();
    await arcade();
    expect(screen.getByRole("status").textContent).toContain(
      "Correct construction",
    );
    click("Next challenge");
    solveTiles(l.challenges[1].phrase.target);
    click("Next challenge");
    solveTiles(l.challenges[2].phrase.target);
    click("Next challenge");
    expect(screen.queryByLabelText("Word tiles")).toBeNull();
    expect(screen.queryByText(l.challenges[0].phrase.target)).toBeNull();
    const input = screen.getByLabelText("Write it from memory");
    fireEvent.change(input, { target: { value: "wrong" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("status").textContent).toContain("Not quite");
    fireEvent.change(input, {
      target: { value: l.challenges[3].phrase.target },
    });
    fireEvent.keyDown(input, { key: "Enter" });
    click("Next challenge");
    expect(screen.queryByText(l.challenges[4].phrase.target)).toBeNull();
    fireEvent.change(screen.getByLabelText("Write it from memory"), {
      target: { value: l.challenges[4].phrase.target },
    });
    click("Check sentence");
    click("Next challenge");
    expect(
      screen.getByText("You built, recalled and transferred it."),
    ).toBeTruthy();
  });
  it("isolates direction and account, and reset affects only the current direction", async () => {
    const view = renderHub();
    await arcade();
    click("Quiero");
    fireEvent.change(screen.getByLabelText(/Practice direction/), {
      target: { value: "es-en" },
    });
    await arcade();
    expect(screen.getByLabelText("Your sentence").textContent).toContain(
      "Toca",
    );
    solveTiles(gravityLesson("es-en").challenges[0].phrase.target);
    click("Reiniciar progreso de prueba");
    click("Confirmar reinicio");
    fireEvent.change(screen.getByLabelText(/Practice direction/), {
      target: { value: "en-es" },
    });
    await arcade();
    expect(screen.getByLabelText("Your sentence").textContent).toBe("Quiero");
    view.unmount();
    renderHub("synthetic-b");
    await arcade();
    expect(screen.getByLabelText("Your sentence").textContent).toContain(
      "Tap words",
    );
  });
});

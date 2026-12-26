// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GravityHub } from "@/components/gravity/GravityHub";
import { approvedSongUrl, discussionDay, pastDiscussion, sessionLesson } from "@/lib/gravity/discussion";
import { gravityStorageKey } from "@/lib/gravity/progress";

afterEach(cleanup);

describe("musical discussion", () => {
  it("uses seven days of practice and keeps the weekly passage bilingual", () => {
    expect(pastDiscussion.days).toHaveLength(7);
    expect(discussionDay(new Date(2027, 0, 4, 12))).toBe(0);
    expect(discussionDay(new Date(2027, 0, 10, 12))).toBe(6);
    expect(pastDiscussion.passage.es).toContain("Me dijiste anoche");
  });
  it("scopes progress by session and direction, and teaches the same intent", () => {
    const es = sessionLesson("en-es", "past");
    const en = sessionLesson("es-en", "past");
    expect(es.challenges).toHaveLength(5);
    expect(es.challenges[0].phrase.target).toBe(en.challenges[0].phrase.meaning);
    expect(gravityStorageKey("a", es)).not.toBe(gravityStorageKey("a", en));
    expect(gravityStorageKey("a", es)).not.toBe(gravityStorageKey("a", sessionLesson("en-es", "starter")));
  });
  it("accepts only HTTPS Suno song pages, not arbitrary media or credential URLs", () => {
    const valid = "https://suno.com/song/00000000-0000-4000-8000-000000000000";
    expect(approvedSongUrl(valid)).toBe(valid);
    for (const invalid of [undefined, "https://example.com/song/1", "javascript:alert(1)", valid + "?secret=1", valid.replace("https:", "http:")]) {
      expect(approvedSongUrl(invalid)).toBeNull();
    }
  });
  it("lets the learner choose the discussion, review a day, hide the passage and practice", async () => {
    window.localStorage.clear();
    render(React.createElement(GravityHub, { userId: "musical-test", onClose: () => {} }));
    fireEvent.change(screen.getByLabelText("Session · Sesión"), { target: { value: "past" } });
    await screen.findByRole("heading", { name: "What happened" });
    fireEvent.click(screen.getByRole("button", { name: "Day 2" }));
    expect(screen.getByText("Ibas a venir")).toBeTruthy();
    expect(screen.getByText(pastDiscussion.passage.es)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide and recite" }));
    expect(screen.queryByText(pastDiscussion.passage.es)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Practice with Sentence Builder" }));
    expect(screen.getByRole("heading", { name: "Sentence Builder" })).toBeTruthy();
    for (const word of ["Me", "dijiste", "anoche"]) fireEvent.click(screen.getByRole("button", { name: word, exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "Check sentence" }));
    expect(screen.getByRole("status").textContent).toContain("Correct construction");
  });
});

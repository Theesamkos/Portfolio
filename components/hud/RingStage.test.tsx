import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { RingUnavailable } from "./RingStage";

describe("the “3D view isn't available” note", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("is a live region that exists before its text does", () => {
    render(<RingUnavailable />);
    const note = screen.getByRole("status");

    // Mounted empty: a screen reader announces a change to a region it already knows.
    expect(note).toBeEmptyDOMElement();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(note).toHaveTextContent(/3D view isn't available here\s*— showing the list/);
    // Same element, new content — not a second region mounted already filled.
    expect(screen.getByRole("status")).toBe(note);
  });
});

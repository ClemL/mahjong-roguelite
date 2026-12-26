// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Modal } from "../Modal";

function Harness({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <Modal
      open={open}
      title="Changelog"
      onClose={() => {
        onClose();
        setOpen(false);
      }}
    >
      Entries
    </Modal>
  );
}

/** jsdom answers history.back() on a later task, as a browser does. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

describe("Back closes a dialog", () => {
  it("holds a history entry while open, and Back closes the dialog", async () => {
    const onClose = vi.fn();
    const before = window.history.length;
    render(<Harness onClose={onClose} />);
    await settle();
    expect(window.history.length).toBe(before + 1);
    expect((window.history.state as Record<string, unknown> | null)?.__overlay).toBeTruthy();

    await act(async () => window.history.back());
    await settle();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closed another way, it takes its entry back so Back is not spent on it", async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect((window.history.state as Record<string, unknown> | null)?.__overlay).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

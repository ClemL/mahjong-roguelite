// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFlip } from "../useFlip";

/** jsdom lays nothing out, so each element is told where it is, and what that is measured from. */
function place(el: HTMLElement, x: number, y: number, parent: Element) {
  for (const [name, value] of [["offsetLeft", x], ["offsetTop", y], ["offsetParent", parent]] as const) {
    Object.defineProperty(el, name, { configurable: true, value });
  }
}

let measure: (row: HTMLElement) => void = () => {};

function Row({ order }: { order: string[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useFlip(ref);
  return (
    <div
      ref={(el) => {
        ref.current = el;
        if (el) measure(el);
      }}
    >
      {order.map((id) => (
        <span key={id} data-tile-id={id} />
      ))}
    </div>
  );
}

describe("useFlip", () => {
  const animate = vi.fn();
  const tiles = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>("[data-tile-id]")];
  afterEach(() => void animate.mockClear());

  it("slides tiles that trade places, but none when only what they are measured from changes", () => {
    HTMLElement.prototype.animate = animate;
    // Turning up, the row is animated: its tiles are measured from it.
    measure = (row) => tiles(row).forEach((el, i) => place(el, i * 60, 0, row));
    const { rerender } = render(<Row order={["a", "b"]} />);
    // The animation over, from the page, where the row sits 660px down.
    measure = (row) => {
      place(row, 14, 660, document.body);
      tiles(row).forEach((el, i) => place(el, 14 + i * 60, 660, document.body));
    };
    rerender(<Row order={["a", "b"]} />);
    expect(animate).not.toHaveBeenCalled();
    rerender(<Row order={["b", "a"]} />);
    expect(animate).toHaveBeenCalledTimes(2);
  });
});
